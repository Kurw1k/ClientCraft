import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import AdmZip from 'adm-zip'
import type { Instance, LoaderType } from '@shared/types'
import { ensureDownload, pathExists } from './http'
import { t } from './i18n'
import { getVersionJson } from './mojang'
import type { MinecraftVersionJson, MojangLibrary, MojangRule } from './mojang'
import { PATHS, instanceDir } from './paths'
import {
  fetchFabricProfile,
  forgeInstallerUrl,
  listLoaderBuilds,
  neoForgeInstallerUrl,
  pickFabricLoader
} from './versions'
import type { LaunchAccount } from './accounts'

export type ProgressFn = (message: string, percent?: number) => void

const DEFAULT_LIBRARIES = 'https://libraries.minecraft.net/'
const ASSET_OBJECTS = 'https://resources.download.minecraft.net'
const CONCURRENCY = 16

interface ResolvedVersion {
  json: MinecraftVersionJson
  /** Версия-родитель, в папке которой лежит client.jar и ассеты. */
  baseId: string
  baseJson: MinecraftVersionJson
}

interface ExtendedVersionJson extends MinecraftVersionJson {
  releaseTime?: string
  time?: string
}

function osName(): 'windows' | 'osx' | 'linux' {
  if (process.platform === 'win32') return 'windows'
  if (process.platform === 'darwin') return 'osx'
  return 'linux'
}

function osArch(): string {
  if (process.arch === 'x64') return 'x86_64'
  if (process.arch === 'ia32') return 'x86'
  if (process.arch === 'arm64') return 'arm64'
  return process.arch
}

function ruleMatches(rule: MojangRule, features: Record<string, boolean>): boolean {
  if (rule.os) {
    if (rule.os.name && rule.os.name !== osName()) return false
    if (rule.os.arch && rule.os.arch.toLowerCase() !== osArch().toLowerCase()) return false
    if (rule.os.version) {
      try {
        if (!new RegExp(rule.os.version).test(os.release())) return false
      } catch {
        return false
      }
    }
  }
  if (rule.features) {
    for (const [key, value] of Object.entries(rule.features)) {
      if (Boolean(features[key]) !== Boolean(value)) return false
    }
  }
  return true
}

function rulesAllow(rules: MojangRule[] | undefined, features: Record<string, boolean> = {}): boolean {
  if (!rules || rules.length === 0) return true
  let allowed = false
  for (const rule of rules) {
    if (ruleMatches(rule, features)) allowed = rule.action === 'allow'
  }
  return allowed
}

/** group:artifact:version[:classifier][@ext] → путь в Maven-репозитории. */
export function mavenPathFromName(name: string): string {
  const [coords, extRaw] = name.split('@')
  const parts = coords.split(':')
  const [group, artifact, version, classifier] = parts
  const ext = extRaw || 'jar'
  const filename = `${artifact}-${version}${classifier ? `-${classifier}` : ''}.${ext}`
  return `${group.replace(/\./g, '/')}/${artifact}/${version}/${filename}`
}

async function runPool<T>(items: T[], limit: number, worker: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next
      next += 1
      if (index >= items.length) return
      await worker(items[index], index)
    }
  })
  await Promise.all(runners)
}

interface AssetIndex {
  objects: Record<string, { hash: string; size: number }>
  virtual?: boolean
  map_to_resources?: boolean
}

function assetObjectPath(hash: string): string {
  return path.join(PATHS.assets, 'objects', hash.slice(0, 2), hash)
}

function assetIndexPath(id: string): string {
  return path.join(PATHS.assets, 'indexes', `${id}.json`)
}

async function ensureAssets(indexId: string, url: string, onProgress: (percent: number) => void): Promise<void> {
  const indexFile = assetIndexPath(indexId)
  await ensureDownload(url, indexFile)

  let index: AssetIndex
  try {
    index = JSON.parse(await fs.promises.readFile(indexFile, 'utf8')) as AssetIndex
  } catch {
    await ensureDownload(url, indexFile)
    index = JSON.parse(await fs.promises.readFile(indexFile, 'utf8')) as AssetIndex
  }

  const entries = Object.entries(index.objects ?? {})
  const missingByHash = new Map<string, { hash: string; size: number }>()
  for (const [, object] of entries) {
    const dest = assetObjectPath(object.hash)
    try {
      const stat = await fs.promises.stat(dest)
      if (stat.size === object.size) continue
    } catch {
      // missing
    }
    missingByHash.set(object.hash, object)
  }
  const missing = [...missingByHash.values()]

  if (missing.length) {
    let done = 0
    let lastPercent = -1
    await runPool(missing, CONCURRENCY, async (object) => {
      const dest = assetObjectPath(object.hash)
      const urlPart = `${object.hash.slice(0, 2)}/${object.hash}`
      await ensureDownload(`${ASSET_OBJECTS}/${urlPart}`, dest, object.size)
      done += 1
      const percent = Math.min(100, Math.round((done / missing.length) * 100))
      if (percent !== lastPercent) {
        lastPercent = percent
        onProgress(percent)
      }
    })
  } else {
    onProgress(100)
  }

  // Legacy versions (1.7 and older) expect a virtual asset tree by name.
  if (index.virtual || index.map_to_resources) {
    const virtualDir = path.join(PATHS.assets, 'virtual', indexId)
    await runPool(entries, CONCURRENCY, async ([name, object]) => {
      const source = assetObjectPath(object.hash)
      if (!(await pathExists(source))) return
      const target = path.join(virtualDir, ...name.split('/'))
      await fs.promises.mkdir(path.dirname(target), { recursive: true })
      if (!(await pathExists(target))) await fs.promises.copyFile(source, target)
    }).catch(() => undefined)
  }
}

function isNativeLibrary(lib: MojangLibrary): boolean {
  return Boolean(lib.natives && lib.natives[osName()])
}

function nativeClassifier(lib: MojangLibrary): string | undefined {
  return lib.natives?.[osName()]
}

async function ensureLibrary(lib: MojangLibrary): Promise<string | null> {
  if (!rulesAllow(lib.rules)) return null

  if (isNativeLibrary(lib)) {
    const classifier = nativeClassifier(lib)
    const artifact = classifier ? lib.downloads?.classifiers?.[classifier] : undefined
    if (!artifact) return null
    const dest = path.join(PATHS.libraries, artifact.path)
    await ensureDownload(artifact.url, dest, artifact.size)
    return null
  }

  const artifact = lib.downloads?.artifact
  if (artifact) {
    const dest = path.join(PATHS.libraries, artifact.path)
    await ensureDownload(artifact.url, dest, artifact.size)
    return dest
  }

  // Fabric-style libraries without downloads block.
  if (lib.name) {
    const relative = mavenPathFromName(lib.name)
    const dest = path.join(PATHS.libraries, relative)
    const url = `${lib.url ?? DEFAULT_LIBRARIES}${relative}`
    await ensureDownload(url, dest, lib.size)
    return dest
  }
  return null
}

function findLocalVersionJson(versionId: string): ExtendedVersionJson | null {
  const file = path.join(PATHS.versions, versionId, `${versionId}.json`)
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as ExtendedVersionJson
  } catch {
    return null
  }
}

async function resolveVersionChain(versionId: string): Promise<ResolvedVersion> {
  const chain: ExtendedVersionJson[] = []
  const seen = new Set<string>()
  let currentId: string | undefined = versionId

  while (currentId) {
    if (seen.has(currentId)) throw new Error(t('Циклическая зависимость версий: {id}', { id: currentId }))
    seen.add(currentId)
    const local = findLocalVersionJson(currentId)
    const json: ExtendedVersionJson =
      local ?? ((await getVersionJson(currentId)) as ExtendedVersionJson)
    chain.unshift({ ...json, id: json.id ?? currentId })
    currentId = json.inheritsFrom
  }

  const base = chain[0]
  const merged: ExtendedVersionJson = {
    ...base,
    libraries: [],
    arguments: { game: [], jvm: [] }
  }
  let mergedGame: Array<string | Record<string, unknown>> = []
  let mergedJvm: Array<string | Record<string, unknown>> = []

  for (const entry of chain) {
    if (entry.id) merged.id = entry.id
    if (entry.mainClass) merged.mainClass = entry.mainClass
    if (entry.type) merged.type = entry.type
    if (entry.javaVersion) merged.javaVersion = entry.javaVersion
    if (entry.assets) merged.assets = entry.assets
    if (entry.assetIndex) merged.assetIndex = entry.assetIndex
    if (entry.downloads) merged.downloads = entry.downloads
    if (entry.logging) merged.logging = entry.logging
    if (entry.minecraftArguments) merged.minecraftArguments = entry.minecraftArguments
    merged.libraries = [...(merged.libraries ?? []), ...(entry.libraries ?? [])]
    mergedGame = [...mergedGame, ...(entry.arguments?.game ?? [])]
    mergedJvm = [...mergedJvm, ...(entry.arguments?.jvm ?? [])]
  }
  merged.arguments = { game: mergedGame, jvm: mergedJvm }
  delete merged.inheritsFrom

  return { json: merged, baseId: base.id, baseJson: base }
}

async function createVanillaInstall(
  mcVersion: string,
  progress: ProgressFn,
  ensureAssetsNow: boolean
): Promise<void> {
  const versionJson = (await getVersionJson(mcVersion)) as ExtendedVersionJson

  progress(t('Подготовка версии Minecraft {version}…', { version: mcVersion }), 2)
  const versionDir = path.join(PATHS.versions, mcVersion)
  await fs.promises.mkdir(versionDir, { recursive: true })
  await fs.promises.writeFile(
    path.join(versionDir, `${mcVersion}.json`),
    JSON.stringify(versionJson, null, 2),
    'utf8'
  )

  const client = versionJson.downloads?.client
  if (!client?.url) {
    throw new Error(t('Mojang не публикует клиент для версии {version}', { version: mcVersion }))
  }
  progress(t('Скачивание клиента Minecraft {version}…', { version: mcVersion }), 5)
  await ensureDownload(client.url, path.join(versionDir, `${mcVersion}.jar`), client.size)

  const libraries = (versionJson.libraries ?? []).filter((lib) => rulesAllow(lib.rules))
  let done = 0
  progress(t('Скачивание библиотек…'), 15)
  await runPool(libraries, CONCURRENCY, async (lib) => {
    await ensureLibrary(lib)
    done += 1
    const percent = 15 + Math.round((done / Math.max(1, libraries.length)) * 35)
    if (done % 5 === 0 || done === libraries.length) {
      progress(t('Библиотеки {done} / {total}', { done, total: libraries.length }), percent)
    }
  })

  if (ensureAssetsNow && versionJson.assetIndex) {
    progress(t('Проверка ресурсов Minecraft…'), 50)
    await ensureAssets(versionJson.assetIndex.id, versionJson.assetIndex.url, (percent) => {
      progress(t('Скачивание ресурсов… {percent}%', { percent }), 50 + Math.round(percent * 0.48))
    })
  }

  const logFile = versionJson.logging?.client?.file
  if (logFile?.url) {
    const dest = path.join(PATHS.assets, 'log_configs', logFile.id)
    await ensureDownload(logFile.url, dest, logFile.size).catch(() => undefined)
  }

  progress(t('Версия {version} установлена', { version: mcVersion }), 100)
}

async function runInstaller(javaPath: string, args: string[], cwd: string, progress: ProgressFn): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(javaPath, args, {
      cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    })
    let tail = ''
    const onData = (chunk: Buffer): void => {
      const text = chunk.toString()
      tail = `${tail}${text}`.slice(-8000)
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (trimmed) progress(trimmed)
      }
    }
    child.stdout?.on('data', onData)
    child.stderr?.on('data', onData)
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve()
      else {
        reject(
          new Error(
            t('Установщик завершился с кодом {code}.\n{tail}', {
              code: code ?? '—',
              tail: tail.split(/\r?\n/).slice(-12).join('\n')
            })
          )
        )
      }
    })
  })
}

async function listInstalledVersionIds(): Promise<Set<string>> {
  try {
    const entries = await fs.promises.readdir(PATHS.versions, { withFileTypes: true })
    return new Set(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name))
  } catch {
    return new Set()
  }
}

async function detectNewVersionDir(
  before: Set<string>,
  startedAt: number,
  matcher: (id: string, json: ExtendedVersionJson) => boolean
): Promise<string | null> {
  let entries: fs.Dirent[] = []
  try {
    entries = await fs.promises.readdir(PATHS.versions, { withFileTypes: true })
  } catch {
    return null
  }
  const candidates: Array<{ id: string; at: number; json: ExtendedVersionJson }> = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (before.has(entry.name)) {
      // Some installers rewrite an existing version folder in place.
      try {
        const stat = await fs.promises.stat(path.join(PATHS.versions, entry.name))
        if (stat.mtimeMs < startedAt - 1500) continue
      } catch {
        continue
      }
    }
    const json = findLocalVersionJson(entry.name)
    if (!json) continue
    if (!matcher(entry.name, json)) continue
    const stat = await fs.promises.stat(path.join(PATHS.versions, entry.name)).catch(() => null)
    candidates.push({ id: entry.name, at: stat?.mtimeMs ?? 0, json })
  }
  if (!candidates.length) return null
  candidates.sort((a, b) => b.at - a.at)
  return candidates[0].id
}

export interface InstallGameOptions {
  loader: LoaderType
  mcVersion: string
  loaderVersion?: string
  javaPath: string
  progress: ProgressFn
}

export interface InstallGameResult {
  versionId: string
  loaderVersion: string
}

export async function installGameVersion(options: InstallGameOptions): Promise<InstallGameResult> {
  const { loader, mcVersion, javaPath, progress } = options

  // Базовая vanilla-версия нужна всем загрузчикам (родитель inheritsFrom).
  await createVanillaInstall(mcVersion, progress, true)

  if (loader === 'vanilla') {
    return { versionId: mcVersion, loaderVersion: mcVersion }
  }

  if (loader === 'fabric') {
    progress(t('Получение профиля Fabric…'), 0)
    const loaderVersion = await pickFabricLoader(mcVersion, options.loaderVersion)
    const profile = await fetchFabricProfile(mcVersion, loaderVersion)
    const versionId = profile.id || `fabric-loader-${loaderVersion}-${mcVersion}`
    const versionDir = path.join(PATHS.versions, versionId)
    await fs.promises.mkdir(versionDir, { recursive: true })
    await fs.promises.writeFile(
      path.join(versionDir, `${versionId}.json`),
      JSON.stringify(profile, null, 2),
      'utf8'
    )

    const libraries = profile.libraries ?? []
    let done = 0
    await runPool(libraries, CONCURRENCY, async (lib) => {
      const relative = mavenPathFromName(lib.name)
      const dest = path.join(PATHS.libraries, relative)
      const url = `${lib.url ?? 'https://maven.fabricmc.net/'}${relative}`
      await ensureDownload(url, dest)
      done += 1
      progress(t('Библиотеки Fabric {done} / {total}', { done, total: libraries.length }), Math.round((done / Math.max(1, libraries.length)) * 100))
    })
    return { versionId, loaderVersion }
  }

  if (loader === 'forge' || loader === 'neoforge') {
    let loaderVersion = options.loaderVersion
    if (!loaderVersion) {
      const builds = await listLoaderBuilds(loader, mcVersion)
      loaderVersion = builds[0]
    }
    if (!loaderVersion) {
      throw new Error(
        t('{loader} не поддерживает Minecraft {version}', {
          loader: loader === 'forge' ? 'Forge' : 'NeoForge',
          version: mcVersion
        })
      )
    }

    const installerUrl =
      loader === 'forge'
        ? forgeInstallerUrl(mcVersion, loaderVersion)
        : neoForgeInstallerUrl(loaderVersion)
    const installerName =
      loader === 'forge'
        ? `forge-${mcVersion}-${loaderVersion}-installer.jar`
        : `neoforge-${loaderVersion}-installer.jar`
    const installerPath = path.join(PATHS.cache, 'installers', installerName)

    progress(t('Скачивание установщика {loader} {version}…', { loader, version: loaderVersion }), 5)
    await ensureDownload(installerUrl, installerPath)

    const before = await listInstalledVersionIds()
    const startedAt = Date.now()
    progress(t('Установка {loader} (может занять несколько минут)…', { loader }), 10)
    await runInstaller(javaPath, ['-jar', installerPath, '--installClient', PATHS.root], PATHS.root, progress)

    const versionId = await detectNewVersionDir(before, startedAt, (id, json) => {
      const text = `${id} ${json.id ?? ''} ${json.mainClass ?? ''}`.toLowerCase()
      if (loader === 'forge') {
        return /forge/.test(text) && !/neoforge/.test(text)
      }
      return /neoforge/.test(text)
    })

    if (!versionId) {
      throw new Error(
        t('{loader} установлен, но не удалось найти установленную версию в папке versions.', {
          loader: loader === 'forge' ? 'Forge' : 'NeoForge'
        })
      )
    }

    // Убедимся, что json лежит под тем же именем, что и папка версии.
    const expected = path.join(PATHS.versions, versionId, `${versionId}.json`)
    if (!(await pathExists(expected))) {
      const source = path.join(PATHS.versions, versionId, `${loaderVersion}.json`)
      if (await pathExists(source)) await fs.promises.copyFile(source, expected)
    }

    await fs.promises.rm(installerPath, { force: true }).catch(() => undefined)
    progress(t('{loader} {version} установлен', { loader, version: loaderVersion }), 100)
    return { versionId, loaderVersion }
  }

  throw new Error(`Unknown loader: ${String(loader)}`)
}

function placeholderValues(
  instance: Instance,
  account: LaunchAccount,
  json: ExtendedVersionJson,
  resolved: ResolvedVersion,
  nativesDir: string,
  classpath: string,
  appVersion: string
): Record<string, string> {
  const assetIndexId = json.assetIndex?.id ?? json.assets ?? resolved.baseId
  const virtualAssets = path.join(PATHS.assets, 'virtual', assetIndexId)
  return {
    auth_player_name: account.name,
    version_name: instance.versionId,
    game_directory: instanceDir(instance.id),
    assets_root: PATHS.assets,
    game_assets: virtualAssets,
    assets_index_name: assetIndexId,
    auth_uuid: account.uuid.replace(/-/g, ''),
    auth_access_token: account.accessToken,
    auth_session: account.accessToken,
    clientid: account.clientId ?? '0',
    auth_xuid: account.xuid ?? '0',
    user_type: account.type === 'microsoft' ? 'msa' : 'legacy',
    user_properties: '{}',
    version_type: json.type ?? 'release',
    natives_directory: nativesDir,
    launcher_name: 'ClientCraft',
    launcher_version: appVersion,
    classpath,
    classpath_separator: path.delimiter,
    library_directory: PATHS.libraries,
    resolution_width: '854',
    resolution_height: '480'
  }
}

function substitute(value: string, params: Record<string, string>): string {
  return value.replace(/\$\{([^}]+)\}/g, (match, key: string) => (key in params ? params[key] : match))
}

function expandArguments(
  list: Array<string | Record<string, unknown>> | undefined,
  features: Record<string, boolean>,
  params: Record<string, string>,
  legacyParams?: Record<string, string>
): string[] {
  if (!list) return []
  const result: string[] = []
  for (const entry of list) {
    if (typeof entry === 'string') {
      result.push(substitute(entry, legacyParams ?? params))
      continue
    }
    if (entry && typeof entry === 'object' && typeof entry.value === 'string') {
      if (rulesAllow(entry.rules as MojangRule[] | undefined, features)) {
        result.push(substitute(entry.value, params))
      }
    }
  }
  return result
}

function splitExtraArgs(value?: string): string[] {
  if (!value?.trim()) return []
  const result: string[] = []
  const regex = /"([^"]*)"|'([^']*)'|(\S+)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(value)) !== null) {
    result.push(match[1] ?? match[2] ?? match[3] ?? '')
  }
  return result.filter(Boolean)
}

function extractNatives(libraries: MojangLibrary[], nativesDir: string): void {
  for (const lib of libraries) {
    if (!rulesAllow(lib.rules)) continue
    if (!isNativeLibrary(lib)) continue
    const classifier = nativeClassifier(lib)
    const artifact = classifier ? lib.downloads?.classifiers?.[classifier] : undefined
    if (!artifact) continue
    const jar = path.join(PATHS.libraries, artifact.path)
    if (!fs.existsSync(jar)) continue
    try {
      const entries = new AdmZip(jar).getEntries()
      const excluded = (lib.extract?.exclude ?? ['META-INF/']).map((prefix) => prefix.toLowerCase())
      for (const entry of entries) {
        if (entry.isDirectory) continue
        const name = entry.entryName.replace(/\\/g, '/')
        if (excluded.some((prefix) => name.toLowerCase().startsWith(prefix))) continue
        const target = path.join(nativesDir, ...name.split('/'))
        if (!target.startsWith(nativesDir)) continue
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.writeFileSync(target, entry.getData())
      }
    } catch {
      // Skip broken native archive; the game will report a missing library.
    }
  }
}

export interface PreparedLaunch {
  command: string
  args: string[]
  cwd: string
  versionName: string
}

/**
 * Готовит запуск игры: докачивает недостающие библиотеки/ассеты,
 * собирает classpath и аргументы JVM/игры.
 */
export async function prepareLaunch(
  instance: Instance,
  javaPath: string,
  account: LaunchAccount,
  progress: ProgressFn
): Promise<PreparedLaunch> {
  progress(t('Подготовка к запуску…'), 0)
  const resolved = await resolveVersionChain(instance.versionId)
  const json = resolved.json

  const libraries = (json.libraries ?? []).filter((lib) => rulesAllow(lib.rules))
  const clientJar = path.join(PATHS.versions, resolved.baseId, `${resolved.baseId}.jar`)
  // Современные Forge/NeoForge запускаются через BootstrapLauncher и подключают
  // пропатченный клиент как модуль `minecraft`. Ванильный client.jar на classpath
  // создаёт второй модуль (например, `_1._21._1`) с теми же пакетами и ломает JPMS.
  const usesBootstrapLauncher = libraries.some((lib) =>
    (lib.name ?? '').startsWith('cpw.mods:bootstraplauncher:')
  )
  if (!usesBootstrapLauncher && !(await pathExists(clientJar))) {
    throw new Error(
      t('Не найден client.jar для {version}. Пересоздайте сборку или проверьте установку.', {
        version: resolved.baseId
      })
    )
  }

  const gameDir = instanceDir(instance.id)
  const nativesDir = path.join(gameDir, 'natives')
  await fs.promises.mkdir(nativesDir, { recursive: true })
  for (const entry of await fs.promises.readdir(nativesDir).catch(() => [] as string[])) {
    await fs.promises.rm(path.join(nativesDir, entry), { recursive: true, force: true }).catch(() => undefined)
  }
  extractNatives(libraries, nativesDir)

  // Собираем classpath и докачиваем недостающие библиотеки.
  let done = 0
  const classpathEntries: string[] = []
  await runPool(libraries, CONCURRENCY, async (lib) => {
    const libraryPath = await ensureLibrary(lib)
    if (libraryPath) classpathEntries.push(libraryPath)
    done += 1
    if (done % 8 === 0 || done === libraries.length) {
      progress(
        t('Проверка библиотек {done} / {total}', { done, total: libraries.length }),
        Math.round((done / Math.max(1, libraries.length)) * 30)
      )
    }
  })
  if (!usesBootstrapLauncher) classpathEntries.push(clientJar)
  const classpath = [...new Set(classpathEntries)].join(path.delimiter)

  if (json.assetIndex) {
    await ensureAssets(json.assetIndex.id, json.assetIndex.url, (percent) => {
      progress(t('Проверка ресурсов… {percent}%', { percent }), 30 + Math.round(percent * 0.5))
    })
  }

  const appVersion = '0.1.0'
  const params = placeholderValues(instance, account, json, resolved, nativesDir, classpath, appVersion)
  const features: Record<string, boolean> = {
    is_demo_user: false,
    has_custom_resolution: false,
    has_quick_plays_support: false,
    is_quick_play_singleplayer: false,
    is_quick_play_multiplayer: false,
    is_quick_play_realms: false
  }

  const jvmArgs: string[] = [
    `-Xms${instance.memoryMinMb}M`,
    `-Xmx${instance.memoryMaxMb}M`,
    '-XX:+UseG1GC',
    '-XX:+ParallelRefProcEnabled',
    '-XX:MaxGCPauseMillis=200',
    '-Dfile.encoding=UTF-8',
    '-Dminecraft.launcher.brand=ClientCraft',
    `-Dminecraft.launcher.version=${appVersion}`
  ]

  const versionJvmArgs = expandArguments(json.arguments?.jvm as Array<string | Record<string, unknown>> | undefined, features, params)
  jvmArgs.push(...versionJvmArgs)

  const logFile = json.logging?.client?.file
  const logArgument = json.logging?.client?.argument
  if (logFile && logArgument) {
    const logPath = path.join(PATHS.assets, 'log_configs', logFile.id)
    if (await pathExists(logPath)) {
      jvmArgs.push(logArgument.replace('${path}', logPath))
    }
  }

  if (!jvmArgs.some((arg) => arg === '-Djava.library.path= ' || arg.startsWith('-Djava.library.path='))) {
    jvmArgs.push(`-Djava.library.path=${nativesDir}`)
  }
  if (!jvmArgs.some((arg) => arg === '-cp' || arg === '-classpath')) {
    jvmArgs.push('-cp', classpath)
  }
  jvmArgs.push(...splitExtraArgs(instance.extraJvmArgs))

  let gameArgs: string[]
  const modernGameArgs = json.arguments?.game ?? []
  if (modernGameArgs.length > 0) {
    gameArgs = expandArguments(
      modernGameArgs as Array<string | Record<string, unknown>>,
      features,
      params
    )
  } else if (json.minecraftArguments) {
    gameArgs = json.minecraftArguments.split(/\s+/).filter(Boolean).map((part) => substitute(part, params))
  } else {
    gameArgs = []
  }

  const mainClass = json.mainClass
  if (!mainClass) {
    throw new Error(t('В версии {version} не указан mainClass', { version: instance.versionId }))
  }

  progress(t('Запуск Minecraft…'), 100)
  return {
    command: javaPath,
    args: [...jvmArgs, mainClass, ...gameArgs],
    cwd: gameDir,
    versionName: instance.versionId
  }
}

/** Реэкспорт для проверки версии при создании. */
export { createVanillaInstall }
