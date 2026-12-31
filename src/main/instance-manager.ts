import fs from 'node:fs'
import path from 'node:path'
import type {
  CreateInstanceInput,
  InstalledMod,
  InstalledModMetadata,
  Instance,
  InstanceUpdate
} from '@shared/types'
import { loaderSupportsMods } from '@shared/types'
import { ensurePaths, instanceDir, isValidInstanceId, PATHS } from './paths'
import { clampMemory, getSettings, recommendedMemoryMb } from './store'
import { t } from './i18n'
import { detectJava, resolveJava } from './java'
import { installGameVersion } from './game'

const INSTANCE_FILE = 'clientcraft.json'
const MODS_META_FILE = 'clientcraft.mods.json'

export type CreateProgress = (message: string, percent?: number) => void

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.promises.access(target)
    return true
  } catch {
    return false
  }
}

function normalizeInstance(instance: Instance): Instance {
  const memoryMinMb = clampMemory(instance.memoryMinMb || 1024)
  const memoryMaxMb = clampMemory(
    instance.memoryMaxMb || Math.max(memoryMinMb, recommendedMemoryMb())
  )
  return {
    ...instance,
    memoryMinMb,
    memoryMaxMb: Math.max(memoryMinMb, memoryMaxMb),
    versionId: instance.versionId || instance.mcVersion
  }
}

async function writeInstance(instance: Instance): Promise<void> {
  const dir = instanceDir(instance.id)
  await fs.promises.mkdir(dir, { recursive: true })
  await fs.promises.writeFile(
    path.join(dir, INSTANCE_FILE),
    JSON.stringify(instance, null, 2),
    'utf8'
  )
}

export async function readInstance(id: string): Promise<Instance> {
  if (!isValidInstanceId(id)) throw new Error(t('Некорректный идентификатор сборки'))
  const dir = instanceDir(id)
  let raw: string
  try {
    raw = await fs.promises.readFile(path.join(dir, INSTANCE_FILE), 'utf8')
  } catch {
    throw new Error(t('Файл конфигурации сборки не найден: {id}', { id }))
  }
  const parsed = JSON.parse(raw) as Instance
  if (!parsed || parsed.id !== id) {
    throw new Error(t('Повреждённый файл конфигурации сборки: {id}', { id }))
  }
  return normalizeInstance(parsed)
}

export async function listInstances(): Promise<Instance[]> {
  await ensurePaths()
  let entries: fs.Dirent[] = []
  try {
    entries = await fs.promises.readdir(PATHS.instances, { withFileTypes: true })
  } catch {
    return []
  }
  const instances: Instance[] = []
  for (const entry of entries) {
    if (!entry.isDirectory() || !isValidInstanceId(entry.name)) continue
    try {
      instances.push(await readInstance(entry.name))
    } catch (error) {
      console.warn(`[instances] skipped ${entry.name}:`, (error as Error).message)
    }
  }
  return instances.sort((a, b) => (b.lastPlayedAt ?? b.createdAt) - (a.lastPlayedAt ?? a.createdAt))
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

async function uniqueInstanceId(name: string): Promise<string> {
  const base = slugify(name) || `instance-${Date.now().toString(36)}`
  let candidate = base
  let counter = 2
  while (await pathExists(instanceDir(candidate))) {
    candidate = `${base}-${counter}`
    counter += 1
    if (counter > 999) throw new Error(t('Не удалось создать уникальный идентификатор сборки'))
  }
  return candidate
}

function validMcVersion(version: string): boolean {
  return /^(?:\d+\.\d+(?:\.\d+)?(?:[-+][\w.-]+)?|\d{2}w\d{2}[a-z])$/.test(version)
}

export async function createInstance(
  input: CreateInstanceInput,
  progress: CreateProgress = () => undefined
): Promise<Instance> {
  const name = input.name?.trim()
  if (!name) throw new Error(t('Укажите название сборки'))
  if (name.length > 64) throw new Error(t('Название сборки не должно превышать 64 символа'))
  if (!input.mcVersion) throw new Error(t('Выберите версию Minecraft'))
  if (!validMcVersion(input.mcVersion)) throw new Error(t('Некорректная версия Minecraft'))
  if (!['vanilla', 'fabric', 'forge', 'neoforge'].includes(input.loader)) {
    throw new Error(t('Неизвестный загрузчик: {loader}', { loader: String(input.loader) }))
  }

  const settings = getSettings()
  progress(t('Определение подходящей версии Java…'), 0)
  const javaRuntime = await resolveJava(input.loader, input.mcVersion, input.javaPath, progress)

  const id = await uniqueInstanceId(name)
  const dir = instanceDir(id)
  await fs.promises.mkdir(dir, { recursive: true })
  if (loaderSupportsMods(input.loader)) {
    await fs.promises.mkdir(path.join(dir, 'mods'), { recursive: true })
  }

  const memoryMinMb = clampMemory(input.memoryMinMb ?? 1024)
  const memoryMaxMb = Math.max(
    memoryMinMb,
    clampMemory(input.memoryMaxMb ?? settings.defaultMemoryMb)
  )

  const now = Date.now()
  const instance: Instance = {
    id,
    name,
    loader: input.loader,
    mcVersion: input.mcVersion,
    loaderVersion: input.loaderVersion,
    versionId: input.mcVersion,
    createdAt: now,
    updatedAt: now,
    javaPath: javaRuntime.path,
    javaMajor: javaRuntime.major,
    memoryMinMb,
    memoryMaxMb
  }

  await writeInstance(instance)
  try {
    const result = await installGameVersion({
      loader: input.loader,
      mcVersion: input.mcVersion,
      loaderVersion: input.loaderVersion,
      javaPath: javaRuntime.path,
      progress
    })
    instance.versionId = result.versionId
    instance.loaderVersion = result.loaderVersion
    instance.updatedAt = Date.now()
    await writeInstance(instance)
  } catch (error) {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => undefined)
    throw error
  }

  progress(t('Сборка готова к запуску'), 100)
  return readInstance(id)
}

export async function updateInstance(id: string, patch: InstanceUpdate): Promise<Instance> {
  const instance = await readInstance(id)
  const next: Instance = { ...instance }

  if (patch.name !== undefined) {
    const name = patch.name.trim()
    if (!name) throw new Error(t('Название сборки не может быть пустым'))
    if (name.length > 64) throw new Error(t('Название сборки не должно превышать 64 символа'))
    next.name = name
  }
  if (patch.memoryMinMb !== undefined) next.memoryMinMb = clampMemory(patch.memoryMinMb)
  if (patch.memoryMaxMb !== undefined) next.memoryMaxMb = clampMemory(patch.memoryMaxMb)
  if (next.memoryMinMb > next.memoryMaxMb) {
    throw new Error(t('Минимальный объём памяти не может превышать максимальный'))
  }
  if (patch.extraJvmArgs !== undefined) {
    next.extraJvmArgs = patch.extraJvmArgs.slice(0, 2000) || undefined
  }
  if (patch.notes !== undefined) next.notes = patch.notes.slice(0, 2000) || undefined
  if (patch.javaPath !== undefined) {
    next.javaPath = patch.javaPath || undefined
    next.javaMajor = undefined
    if (next.javaPath) {
      const runtime = (await detectJava(true)).find(
        (candidate) => path.resolve(candidate.path) === path.resolve(next.javaPath as string)
      )
      if (runtime) next.javaMajor = runtime.major
    }
  }

  next.updatedAt = Date.now()
  await writeInstance(next)
  return readInstance(id)
}

export async function markPlayed(id: string): Promise<void> {
  const instance = await readInstance(id)
  instance.lastPlayedAt = Date.now()
  instance.updatedAt = Date.now()
  await writeInstance(instance)
}

export async function deleteInstanceFiles(id: string): Promise<void> {
  await fs.promises.rm(instanceDir(id), { recursive: true, force: true })
}

export function modsFolder(id: string): string {
  return path.join(instanceDir(id), 'mods')
}

export async function ensureModsFolder(id: string): Promise<string> {
  const dir = modsFolder(id)
  await fs.promises.mkdir(dir, { recursive: true })
  return dir
}

/** Отключённые файлы получают суффикс .disabled. */
export function baseModFilename(filename: string): string {
  return filename.replace(/\.(disabled|deactivated)$/i, '')
}

function metaPath(id: string): string {
  return path.join(instanceDir(id), MODS_META_FILE)
}

export async function readModMetadata(id: string): Promise<InstalledModMetadata[]> {
  try {
    const raw = await fs.promises.readFile(metaPath(id), 'utf8')
    const parsed = JSON.parse(raw) as InstalledModMetadata[] | { entries?: InstalledModMetadata[] }
    const entries = Array.isArray(parsed) ? parsed : parsed?.entries
    if (!Array.isArray(entries)) return []
    return entries.filter((entry) => entry && typeof entry.filename === 'string')
  } catch {
    return []
  }
}

async function writeModMetadata(id: string, entries: InstalledModMetadata[]): Promise<void> {
  await fs.promises.mkdir(instanceDir(id), { recursive: true })
  await fs.promises.writeFile(metaPath(id), JSON.stringify({ entries }, null, 2), 'utf8')
}

export async function recordModMetadata(
  id: string,
  metadata: InstalledModMetadata
): Promise<void> {
  const entries = await readModMetadata(id)
  const filtered = entries.filter(
    (entry) =>
      !(
        entry.filename.toLowerCase() === metadata.filename.toLowerCase() ||
        (metadata.projectId &&
          entry.projectId === metadata.projectId &&
          entry.source === metadata.source)
      )
  )
  filtered.push(metadata)
  await writeModMetadata(id, filtered)
}

export async function forgetModMetadata(id: string, filename: string): Promise<void> {
  const base = baseModFilename(filename).toLowerCase()
  const entries = (await readModMetadata(id)).filter(
    (entry) => entry.filename.toLowerCase() !== base
  )
  await writeModMetadata(id, entries)
}

export async function installedMods(id: string): Promise<InstalledMod[]> {
  const result: InstalledMod[] = []
  const metadata = await readModMetadata(id)
  const byFile = new Map<string, InstalledModMetadata>()
  for (const entry of metadata) {
    byFile.set(entry.filename.toLowerCase(), entry)
  }

  const dir = modsFolder(id)
  let entries: fs.Dirent[] = []
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true })
  } catch {
    return result
  }
  for (const entry of entries) {
    if (!entry.isFile() || entry.name.endsWith('.part')) continue
    const full = path.join(dir, entry.name)
    try {
      const stat = await fs.promises.stat(full)
      const disabled = /\.(disabled|deactivated)$/i.test(entry.name)
      const base = baseModFilename(entry.name)
      const meta = byFile.get(base.toLowerCase())
      result.push({
        filename: entry.name,
        size: stat.size,
        installedAt: stat.mtimeMs,
        enabled: !disabled,
        source: meta?.source ?? 'manual',
        projectId: meta?.projectId,
        versionId: meta?.versionId,
        version: meta?.version,
        name: meta?.name
      })
    } catch {
      // ignore
    }
  }
  return result.sort((a, b) => b.installedAt - a.installedAt)
}

export async function deleteModFile(id: string, filename: string): Promise<InstalledMod[]> {
  if (path.basename(filename) !== filename) throw new Error(t('Некорректное имя файла'))
  const dir = modsFolder(id)
  const target = path.join(dir, filename)
  if (!target.startsWith(dir)) throw new Error(t('Некорректный путь к файлу мода'))
  await fs.promises.rm(target, { force: true })
  await forgetModMetadata(id, filename)
  return installedMods(id)
}

export async function setModEnabled(
  id: string,
  filename: string,
  enabled: boolean
): Promise<InstalledMod[]> {
  if (path.basename(filename) !== filename) throw new Error(t('Некорректное имя файла'))
  const dir = modsFolder(id)
  const base = baseModFilename(filename)
  const targetName = enabled ? base : `${base}.disabled`
  if (targetName === filename) return installedMods(id)

  const source = path.join(dir, filename)
  const target = path.join(dir, targetName)
  if (!source.startsWith(dir) || !target.startsWith(dir)) {
    throw new Error(t('Некорректный путь к файлу мода'))
  }
  if (!(await pathExists(source))) throw new Error(t('Файл {file} не найден', { file: filename }))
  if (await pathExists(target)) {
    throw new Error(
      enabled
        ? t('Файл {file} уже существует — удалите дубликат', { file: targetName })
        : t('Файл {file} уже существует', { file: targetName })
    )
  }
  await fs.promises.rename(source, target)
  return installedMods(id)
}

export async function ensureInstanceFolder(id: string, subfolder?: string): Promise<string> {
  const base = instanceDir(id)
  if (!subfolder) return base
  const safeSub = subfolder.replace(/[^a-zA-Z0-9_-]/g, '')
  const dir = path.join(base, safeSub)
  await fs.promises.mkdir(dir, { recursive: true })
  return dir
}
