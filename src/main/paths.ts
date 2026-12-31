import { app } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const APP_ID = 'com.clientcraft.launcher'
export const APP_NAME = 'ClientCraft'
export const DISPLAY_NAME = 'ClientCraft'

/**
 * Root layout (per platform):
 *  - Windows: %APPDATA%/ClientCraft
 *  - Linux:   ~/.config/ClientCraft
 */
export const PATHS = {
  root: path.join(app.getPath('appData'), APP_NAME),
  instances: '',
  runtimes: '',
  versions: '',
  libraries: '',
  assets: '',
  cache: '',
  logs: ''
}

PATHS.instances = path.join(PATHS.root, 'instances')
PATHS.runtimes = path.join(PATHS.root, 'runtimes')
PATHS.versions = path.join(PATHS.root, 'versions')
PATHS.libraries = path.join(PATHS.root, 'libraries')
PATHS.assets = path.join(PATHS.root, 'assets')
PATHS.logs = path.join(PATHS.root, 'logs')

function resolveCacheDir(): string {
  const home = os.homedir()
  if (process.platform === 'win32') {
    const base = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local')
    return path.join(base, APP_NAME, 'cache')
  }
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Caches', APP_NAME)
  }
  const base = process.env.XDG_CACHE_HOME || path.join(home, '.cache')
  return path.join(base, APP_NAME)
}

PATHS.cache = resolveCacheDir()

export function ensurePaths(): void {
  for (const dir of Object.values(PATHS)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  // Forge/NeoForge installer requires launcher_profiles.json in the game directory.
  const profilesFile = path.join(PATHS.root, 'launcher_profiles.json')
  if (!fs.existsSync(profilesFile)) {
    fs.writeFileSync(profilesFile, JSON.stringify({ profiles: {}, version: 3 }, null, 2), 'utf8')
  }
}

const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/

export function isValidInstanceId(id: string): boolean {
  return SAFE_ID.test(id)
}

export function instanceDir(id: string): string {
  if (!isValidInstanceId(id)) throw new Error(`Invalid instance id: ${id}`)
  return path.join(PATHS.instances, id)
}

export function isPathInside(parent: string, child: string): boolean {
  const relative = path.relative(path.resolve(parent), path.resolve(child))
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

export function resolveInside(parent: string, ...parts: string[]): string {
  const target = path.resolve(parent, ...parts)
  if (!isPathInside(parent, target)) throw new Error('Path escapes the launcher directory')
  return target
}

export function javaExecutableName(): string {
  return process.platform === 'win32' ? 'java.exe' : 'java'
}
