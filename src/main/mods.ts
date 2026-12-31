import fs from 'node:fs'
import path from 'node:path'
import type {
  Instance,
  InstalledMod,
  LoaderType,
  ModDependencyPlanItem,
  ModInstallInput,
  ModInstallPlan,
  ModSearchParams,
  ModSearchResult,
  ModUpdateStatus,
  ModVersionInfo,
  ModVersionsInput
} from '@shared/types'
import { loaderSupportsMods } from '@shared/types'
import { broadcast } from './events'
import { downloadFile, fetchJson } from './http'
import { t } from './i18n'
import { getSettings } from './store'
import {
  baseModFilename,
  ensureModsFolder,
  modsFolder,
  readInstance,
  readModMetadata,
  recordModMetadata
} from './instance-manager'

const MODRINTH_API = 'https://api.modrinth.com/v2'
const CURSEFORGE_API = 'https://api.curseforge.com/v1'
const CURSEFORGE_GAME_ID = 432

interface ModrinthHit {
  project_id: string
  slug: string
  title: string
  description: string
  author: string
  downloads: number
  icon_url?: string
  categories: string[]
  display_categories?: string[]
}

interface ModrinthSearchResponse {
  hits: ModrinthHit[]
}

interface ModrinthDependency {
  version_id?: string | null
  project_id?: string | null
  file_name?: string | null
  dependency_type?: 'required' | 'optional' | 'incompatible' | 'embedded' | string
}

interface ModrinthVersion {
  id: string
  project_id?: string
  name: string
  version_number: string
  date_published: string
  game_versions?: string[]
  loaders?: string[]
  files: Array<{ url: string; filename: string; primary: boolean; size: number }>
  version_type?: 'release' | 'beta' | 'alpha'
  dependencies?: ModrinthDependency[]
}

interface CurseForgeMod {
  id: number
  name: string
  slug: string
  summary: string
  downloadCount: number
  logo?: { thumbnailUrl?: string }
  authors?: Array<{ name: string }>
  categories?: Array<{ name: string }>
}

interface CurseForgeSearchResponse {
  data: CurseForgeMod[]
}

interface CurseForgeDependency {
  modId: number
  relationType: number
}

interface CurseForgeFile {
  id: number
  fileName: string
  displayName?: string
  fileDate: string
  downloadUrl: string | null
  fileLength: number
  gameVersions: string[]
  releaseType?: number
  dependencies?: CurseForgeDependency[]
}

interface CurseForgeFilesResponse {
  data: CurseForgeFile[]
}

interface CurseForgeFileResponse {
  data: CurseForgeFile
}

const CURSEFORGE_PAGE_SIZE = 50
const CURSEFORGE_MAX_PAGES = 20
const NON_LOADER_TAGS = new Set(['client', 'server', 'datapack'])

function modrinthLoaders(loader: LoaderType): string[] {
  switch (loader) {
    case 'fabric':
      return ['fabric']
    case 'forge':
      return ['forge']
    case 'neoforge':
      return ['neoforge']
    default:
      throw new Error(
        t('MODS_UNSUPPORTED:Этот загрузчик не поддерживает моды. Выберите Fabric, Forge или NeoForge.')
      )
  }
}

function curseForgeLoaderType(loader: LoaderType): number | undefined {
  switch (loader) {
    case 'forge':
      return 1
    case 'fabric':
      return 4
    case 'neoforge':
      return 6
    default:
      return undefined
  }
}

function isMinecraftVersion(value: string): boolean {
  return /^\d+(?:\.\d+)+$/.test(value)
}

/** CurseForge кладёт версии Minecraft и названия загрузчиков в один массив. */
function splitCurseForgeTags(values: string[]): { gameVersions: string[]; loaders: string[] } {
  const gameVersions: string[] = []
  const loaders: string[] = []
  for (const value of values) {
    if (isMinecraftVersion(value)) gameVersions.push(value)
    else if (!NON_LOADER_TAGS.has(value.toLowerCase())) loaders.push(value)
  }
  return { gameVersions, loaders }
}

function versionCompatible(
  loader: LoaderType,
  loaders: string[],
  gameVersions: string[],
  gameVersion: string
): boolean {
  const accepted = modrinthLoaders(loader)
  const normalized = loaders.map((value) => value.toLowerCase())
  const loaderOk =
    normalized.length === 0 || accepted.some((tag) => normalized.includes(tag.toLowerCase()))
  if (!loaderOk) return false
  return gameVersions.includes(gameVersion)
}

function curseForgeKey(): string {
  const apiKey = getSettings().curseforgeApiKey.trim()
  if (!apiKey) {
    throw new Error(
      t('CURSEFORGE_KEY_REQUIRED:Для загрузки с CurseForge добавьте API-ключ в настройках приложения')
    )
  }
  return apiKey
}

function sanitizeFilename(name: string): string {
  return path.basename(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

interface ResolvedDependencyRef {
  source: 'modrinth' | 'curseforge'
  projectId?: string
  versionId?: string
}

interface ResolvedModFile {
  url: string
  filename: string
  versionId: string
  version: string
  source: 'modrinth' | 'curseforge'
  projectId: string
  name?: string
  loaders?: string[]
  gameVersions?: string[]
  requiredDeps: ResolvedDependencyRef[]
}

interface ModMetaInput {
  source: 'modrinth' | 'curseforge'
  projectId?: string
  versionId?: string
  version?: string
  name?: string
}

function modrinthRequiredDeps(version: ModrinthVersion): ResolvedDependencyRef[] {
  return (version.dependencies ?? [])
    .filter((dep) => dep.dependency_type === 'required')
    .map((dep) => ({
      source: 'modrinth' as const,
      projectId: dep.project_id ?? undefined,
      versionId: dep.version_id ?? undefined
    }))
    .filter((dep) => Boolean(dep.projectId || dep.versionId))
}

/** CurseForge relationType 3 = RequiredDependency. */
function curseForgeRequiredDeps(file: CurseForgeFile): ResolvedDependencyRef[] {
  return (file.dependencies ?? [])
    .filter((dep) => dep.relationType === 3)
    .map((dep) => ({ source: 'curseforge' as const, projectId: String(dep.modId) }))
}

async function resolveModrinthFile(
  loader: LoaderType,
  gameVersion: string,
  projectId: string,
  name: string
): Promise<ResolvedModFile> {
  const loaders = modrinthLoaders(loader)
  const url = new URL(`${MODRINTH_API}/project/${encodeURIComponent(projectId)}/version`)
  url.searchParams.set('game_versions', JSON.stringify([gameVersion]))
  url.searchParams.set('loaders', JSON.stringify(loaders))

  const versions = await fetchJson<ModrinthVersion[]>(url.toString())
  const channels = getSettings().releaseChannels ?? ['release']
  const includeRelease = channels.includes('release')
  const includeBeta = channels.includes('beta')
  const includeAlpha = channels.includes('alpha')
  const filteredVersions = versions.filter((v) => {
    const vt = v.version_type ?? 'release'
    if (includeRelease && vt === 'release') return true
    if (includeBeta && vt === 'beta') return true
    if (includeAlpha && vt === 'alpha') return true
    return false
  })
  if (!filteredVersions.length) {
    throw new Error(
      t('NO_COMPATIBLE_FILE:Нет сборки «{name}» для Minecraft {version} ({loader})', {
        name,
        version: gameVersion,
        loader
      })
    )
  }
  filteredVersions.sort((a, b) => b.date_published.localeCompare(a.date_published))
  const chosen = filteredVersions[0]
  const file = chosen.files.find((candidate) => candidate.primary) ?? chosen.files[0]
  if (!file?.url) throw new Error(t('У проекта нет доступного файла для скачивания'))
  return {
    url: file.url,
    filename: file.filename,
    versionId: chosen.id,
    version: chosen.version_number || chosen.name || file.filename,
    source: 'modrinth',
    projectId,
    loaders: chosen.loaders ?? [],
    gameVersions: chosen.game_versions ?? [],
    requiredDeps: modrinthRequiredDeps(chosen)
  }
}

async function resolveCurseForgeFile(
  loader: LoaderType,
  gameVersion: string,
  projectId: string
): Promise<ResolvedModFile> {
  const apiKey = curseForgeKey()
  const url = new URL(`${CURSEFORGE_API}/mods/${encodeURIComponent(projectId)}/files`)
  url.searchParams.set('gameVersion', gameVersion)
  url.searchParams.set('pageSize', '50')
  const loaderType = curseForgeLoaderType(loader)
  if (loaderType !== undefined) url.searchParams.set('modLoaderType', String(loaderType))

  const response = await fetchJson<CurseForgeFilesResponse>(url.toString(), {
    headers: { 'x-api-key': apiKey }
  })
  const channels = getSettings().releaseChannels ?? ['release']
  const allowedTypes = new Set<number>()
  if (channels.includes('release')) allowedTypes.add(1)
  if (channels.includes('beta')) allowedTypes.add(2)
  if (channels.includes('alpha')) allowedTypes.add(3)
  const files = (response.data ?? [])
    .filter((file) => file.fileName.toLowerCase().endsWith('.jar'))
    .filter((file) => allowedTypes.has(file.releaseType ?? 1))
    .sort((a, b) => b.fileDate.localeCompare(a.fileDate))
  const file = files.find((candidate) => Boolean(candidate.downloadUrl))
  if (!file) {
    throw new Error(
      t(
        'DOWNLOAD_UNAVAILABLE:Автор мода запретил стороннее скачивание на CurseForge — установите файл вручную'
      )
    )
  }
  return {
    url: file.downloadUrl as string,
    filename: file.fileName,
    versionId: String(file.id),
    version: file.displayName || file.fileName,
    source: 'curseforge',
    projectId,
    requiredDeps: curseForgeRequiredDeps(file)
  }
}

async function resolveModrinthVersionFile(
  projectId: string,
  versionId: string
): Promise<ResolvedModFile> {
  const version = await fetchJson<ModrinthVersion>(
    `${MODRINTH_API}/version/${encodeURIComponent(versionId)}`
  )
  if (version.project_id && version.project_id !== projectId) {
    throw new Error(t('Выбранная версия не принадлежит этому проекту'))
  }
  const file = version.files.find((candidate) => candidate.primary) ?? version.files[0]
  if (!file?.url) throw new Error(t('У выбранной версии нет доступного файла для скачивания'))
  return {
    url: file.url,
    filename: file.filename,
    versionId: version.id,
    version: version.version_number || version.name || file.filename,
    source: 'modrinth',
    projectId,
    loaders: version.loaders ?? [],
    gameVersions: version.game_versions ?? [],
    requiredDeps: modrinthRequiredDeps(version)
  }
}

async function resolveCurseForgeVersionFile(
  projectId: string,
  fileId: string
): Promise<ResolvedModFile> {
  const apiKey = curseForgeKey()
  const response = await fetchJson<CurseForgeFileResponse>(
    `${CURSEFORGE_API}/mods/${encodeURIComponent(projectId)}/files/${encodeURIComponent(fileId)}`,
    { headers: { 'x-api-key': apiKey } }
  )
  const file = response.data
  if (!file?.downloadUrl) {
    throw new Error(
      t(
        'DOWNLOAD_UNAVAILABLE:Автор мода запретил стороннее скачивание этой версии на CurseForge — установите файл вручную'
      )
    )
  }
  return {
    url: file.downloadUrl,
    filename: file.fileName,
    versionId: String(file.id),
    version: file.displayName || file.fileName,
    source: 'curseforge',
    projectId,
    requiredDeps: curseForgeRequiredDeps(file)
  }
}

const projectNameCache = new Map<string, string | undefined>()

async function fetchProjectName(
  source: 'modrinth' | 'curseforge',
  projectId: string
): Promise<string | undefined> {
  const key = `${source}:${projectId}`
  if (projectNameCache.has(key)) return projectNameCache.get(key)
  let name: string | undefined
  try {
    if (source === 'modrinth') {
      const data = await fetchJson<{ title?: string }>(
        `${MODRINTH_API}/project/${encodeURIComponent(projectId)}`
      )
      name = data.title || undefined
    } else {
      const apiKey = curseForgeKey()
      const response = await fetchJson<{ data?: { name?: string } }>(
        `${CURSEFORGE_API}/mods/${encodeURIComponent(projectId)}`,
        { headers: { 'x-api-key': apiKey } }
      )
      name = response.data?.name || undefined
    }
  } catch {
    name = undefined
  }
  projectNameCache.set(key, name)
  return name
}

interface ResolvedDependency {
  resolved: ResolvedModFile
  name: string
}

const MAX_DEPENDENCIES = 60

/**
 * Рекурсивно собирает недостающие обязательные зависимости для файла.
 * Уже установленные проекты и необязательные/встроенные зависимости пропускаются.
 */
async function resolveDependencies(
  instance: Instance,
  target: ResolvedModFile,
  loader: LoaderType,
  gameVersion: string
): Promise<ResolvedDependency[]> {
  const metadata = await readModMetadata(instance.id)
  const installed = new Set(
    metadata
      .filter((entry) => entry.source !== 'manual' && Boolean(entry.projectId))
      .map((entry) => `${entry.source}:${entry.projectId}`)
  )
  const seen = new Set<string>()
  if (target.projectId) seen.add(`${target.source}:${target.projectId}`)

  const queue: ResolvedDependencyRef[] = [...target.requiredDeps]
  const result: ResolvedDependency[] = []

  while (queue.length > 0 && result.length < MAX_DEPENDENCIES) {
    const ref = queue.shift() as ResolvedDependencyRef
    let projectId = ref.projectId

    if (ref.source === 'modrinth' && !projectId && ref.versionId) {
      try {
        const version = await fetchJson<ModrinthVersion>(
          `${MODRINTH_API}/version/${encodeURIComponent(ref.versionId)}`
        )
        projectId = version.project_id
      } catch {
        // Not resolvable — skip this dependency.
      }
    }
    if (!projectId) continue

    const key = `${ref.source}:${projectId}`
    if (seen.has(key)) continue
    seen.add(key)
    if (installed.has(key)) continue

    let resolved: ResolvedModFile
    try {
      if (ref.source === 'modrinth') {
        let chosen: ResolvedModFile | null = null
        if (ref.versionId) {
          try {
            const candidate = await resolveModrinthVersionFile(projectId, ref.versionId)
            if (
              versionCompatible(
                loader,
                candidate.loaders ?? [],
                candidate.gameVersions ?? [],
                gameVersion
              )
            ) {
              chosen = candidate
            }
          } catch {
            // Fall back to the latest compatible file below.
          }
        }
        if (!chosen) {
          const projectName = await fetchProjectName('modrinth', projectId)
          chosen = await resolveModrinthFile(loader, gameVersion, projectId, projectName ?? projectId)
        }
        resolved = chosen
      } else {
        resolved = await resolveCurseForgeFile(loader, gameVersion, projectId)
      }
    } catch (error) {
      throw new Error(
        t('Не удалось разрешить зависимость {id}: {error}', {
          id: projectId,
          error: (error as Error).message
        })
      )
    }

    const name = (await fetchProjectName(resolved.source, resolved.projectId)) ?? resolved.filename
    resolved.name = name
    result.push({ resolved, name })
    queue.push(...resolved.requiredDeps)
  }

  return result
}

async function resolveTargetFile(input: ModInstallInput): Promise<ResolvedModFile> {
  const resolved =
    input.source === 'modrinth'
      ? input.versionId
        ? await resolveModrinthVersionFile(input.projectId, input.versionId)
        : await resolveModrinthFile(input.loader, input.gameVersion, input.projectId, input.name)
      : input.versionId
        ? await resolveCurseForgeVersionFile(input.projectId, input.versionId)
        : await resolveCurseForgeFile(input.loader, input.gameVersion, input.projectId)
  return { ...resolved, name: input.name }
}

function buildPlan(
  targetName: string,
  target: ResolvedModFile,
  dependencies: ResolvedDependency[]
): ModInstallPlan {
  const items: ModDependencyPlanItem[] = dependencies.map(({ resolved, name }) => ({
    source: resolved.source,
    projectId: resolved.projectId,
    name,
    versionId: resolved.versionId,
    version: resolved.version,
    fileName: resolved.filename
  }))
  return {
    targetName,
    targetVersion: target.version,
    targetFileName: target.filename,
    dependencies: items
  }
}

export async function planModInstall(input: ModInstallInput): Promise<ModInstallPlan> {
  const instance = await readInstance(input.instanceId)
  const target = await resolveTargetFile(input)
  const dependencies = await resolveDependencies(instance, target, input.loader, input.gameVersion)
  return buildPlan(input.name, target, dependencies)
}

async function downloadDependencies(instanceId: string, dependencies: ResolvedDependency[]): Promise<void> {
  for (const dependency of dependencies) {
    broadcast('progress', {
      scope: 'mod',
      message: t('Установка зависимости: {name}…', { name: dependency.name }),
      instanceId
    })
    const { resolved } = dependency
    await downloadMod(resolved.url, resolved.filename, instanceId, {
      source: resolved.source,
      projectId: resolved.projectId,
      versionId: resolved.versionId,
      version: resolved.version,
      name: dependency.name
    })
  }
}

async function resolveUpdateTarget(
  instance: Instance,
  entry: { source: 'modrinth' | 'curseforge' | 'manual'; projectId?: string; name?: string; filename: string }
): Promise<ResolvedModFile> {
  if (!entry.projectId || entry.source === 'manual') {
    throw new Error(
      t('NO_SOURCE:Для этого файла нет данных об источнике — обновите его вручную')
    )
  }
  const resolved =
    entry.source === 'curseforge'
      ? await resolveCurseForgeFile(instance.loader, instance.mcVersion, entry.projectId)
      : await resolveModrinthFile(
          instance.loader,
          instance.mcVersion,
          entry.projectId,
          entry.name || entry.filename
        )
  return { ...resolved, name: entry.name ?? resolved.name ?? entry.filename }
}

export async function planModUpdate(instanceId: string, filename: string): Promise<ModInstallPlan> {
  const instance = await readInstance(instanceId)
  const base = baseModFilename(filename)
  const metadata = await readModMetadata(instanceId)
  const entry = metadata.find(
    (candidate) => candidate.filename.toLowerCase() === base.toLowerCase()
  )
  if (!entry?.projectId || entry.source === 'manual') {
    throw new Error(
      t('NO_SOURCE:Для этого файла нет данных об источнике — обновите его вручную')
    )
  }
  const target = await resolveUpdateTarget(instance, entry)
  const dependencies = await resolveDependencies(
    instance,
    target,
    instance.loader,
    instance.mcVersion
  )
  return buildPlan(entry.name ?? base, target, dependencies)
}

/** Полный список файлов проекта: нужен для выбора и отката на старые версии. */
export async function listModVersions(input: ModVersionsInput): Promise<ModVersionInfo[]> {
  const channels = input.releaseChannels ?? ['release']
  const modrinthTypes = new Set<string>()
  if (channels.includes('release')) modrinthTypes.add('release')
  if (channels.includes('beta')) modrinthTypes.add('beta')
  if (channels.includes('alpha')) modrinthTypes.add('alpha')

  const curseforgeTypes = new Set<number>()
  if (channels.includes('release')) curseforgeTypes.add(1)
  if (channels.includes('beta')) curseforgeTypes.add(2)
  if (channels.includes('alpha')) curseforgeTypes.add(3)

  if (input.source === 'modrinth') {
    const versions = await fetchJson<ModrinthVersion[]>(
      `${MODRINTH_API}/project/${encodeURIComponent(input.projectId)}/version`
    )
    return (versions ?? [])
      .map((version): ModVersionInfo & { version_type?: string } => {
        const file = version.files.find((candidate) => candidate.primary) ?? version.files[0]
        const loaders = version.loaders ?? []
        const gameVersions = version.game_versions ?? []
        return {
          id: version.id,
          name: version.version_number || version.name || file?.filename || version.id,
          fileName: file?.filename ?? '',
          fileSize: file?.size,
          publishedAt: version.date_published,
          gameVersions,
          loaders,
          compatible: versionCompatible(input.loader, loaders, gameVersions, input.gameVersion),
          downloadable: Boolean(file?.url),
          version_type: version.version_type
        }
      })
      .filter(
        (version) =>
          version.compatible &&
          version.fileName.toLowerCase().endsWith('.jar') &&
          modrinthTypes.has(version.version_type ?? 'release')
      )
      .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  }

  const apiKey = curseForgeKey()
  const files: CurseForgeFile[] = []
  for (let page = 0; page < CURSEFORGE_MAX_PAGES; page += 1) {
    const url = new URL(`${CURSEFORGE_API}/mods/${encodeURIComponent(input.projectId)}/files`)
    url.searchParams.set('pageSize', String(CURSEFORGE_PAGE_SIZE))
    url.searchParams.set('index', String(page))
    const response = await fetchJson<CurseForgeFilesResponse>(url.toString(), {
      headers: { 'x-api-key': apiKey }
    })
    const batch = response.data ?? []
    files.push(...batch)
    if (batch.length < CURSEFORGE_PAGE_SIZE) break
  }

  return files
    .filter((file) => file.fileName.toLowerCase().endsWith('.jar'))
    .filter((file) => curseforgeTypes.has(file.releaseType ?? 1))
    .map((file): ModVersionInfo => {
      const { gameVersions, loaders } = splitCurseForgeTags(file.gameVersions ?? [])
      return {
        id: String(file.id),
        name: file.displayName || file.fileName,
        fileName: file.fileName,
        fileSize: file.fileLength,
        publishedAt: file.fileDate,
        gameVersions,
        loaders,
        compatible: versionCompatible(input.loader, loaders, gameVersions, input.gameVersion),
        downloadable: Boolean(file.downloadUrl)
      }
    })
    .filter((version) => version.compatible)
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
}

async function downloadMod(
  url: string,
  filename: string,
  instanceId: string,
  meta: ModMetaInput
): Promise<InstalledMod> {
  if (!isHttpUrl(url)) throw new Error(t('Источник вернул некорректную ссылку на файл'))
  const folder = await ensureModsFolder(instanceId)
  const safeName = sanitizeFilename(filename)
  if (!safeName) throw new Error(t('Не удалось определить имя файла мода'))
  const destination = path.join(folder, safeName)
  await fs.promises.rm(destination, { force: true })
  await downloadFile(url, destination, (received, total) => {
    const percent = total > 0 ? Math.round((received / total) * 100) : undefined
    const mb = (received / 1024 / 1024).toFixed(1)
    broadcast('progress', {
      scope: 'mod',
      message: t('Скачивание {file}: {size} МБ', { file: safeName, size: mb }),
      percent,
      instanceId
    })
  })
  const stat = await fs.promises.stat(destination)
  const installedAt = stat.mtimeMs
  await recordModMetadata(instanceId, {
    filename: safeName,
    source: meta.source,
    projectId: meta.projectId,
    versionId: meta.versionId,
    version: meta.version,
    name: meta.name,
    installedAt
  })
  return {
    filename: safeName,
    size: stat.size,
    installedAt,
    enabled: true,
    source: meta.source,
    projectId: meta.projectId,
    versionId: meta.versionId,
    version: meta.version,
    name: meta.name
  }
}

export async function searchMods(params: ModSearchParams): Promise<ModSearchResult[]> {
  if (!loaderSupportsMods(params.loader)) {
    throw new Error(t('Выбранный загрузчик не поддерживает моды'))
  }
  const loaders = modrinthLoaders(params.loader)

  if (params.source === 'modrinth') {
    const facets: Array<Array<string>> = [['project_type:mod']]
    if (params.gameVersion) facets.push([`versions:${params.gameVersion}`])
    if (loaders.length) facets.push(loaders.map((loader) => `categories:${loader}`))

    const url = new URL(`${MODRINTH_API}/search`)
    url.searchParams.set('query', params.query.trim())
    url.searchParams.set('limit', '24')
    url.searchParams.set('index', 'relevance')
    url.searchParams.set('facets', JSON.stringify(facets))

    const response = await fetchJson<ModrinthSearchResponse>(url.toString())
    return (response.hits ?? []).map((hit) => ({
      id: hit.project_id,
      source: 'modrinth',
      slug: hit.slug,
      name: hit.title,
      summary: hit.description,
      author: hit.author,
      downloads: hit.downloads,
      iconUrl: hit.icon_url,
      categories: (hit.display_categories ?? hit.categories ?? []).slice(0, 6)
    }))
  }

  const apiKey = getSettings().curseforgeApiKey.trim()
  if (!apiKey) {
    throw new Error(
      t('CURSEFORGE_KEY_REQUIRED:Для поиска на CurseForge добавьте API-ключ в настройках приложения')
    )
  }

  const url = new URL(`${CURSEFORGE_API}/mods/search`)
  url.searchParams.set('gameId', String(CURSEFORGE_GAME_ID))
  url.searchParams.set('classId', '6')
  url.searchParams.set('searchFilter', params.query.trim())
  if (params.gameVersion) url.searchParams.set('gameVersion', params.gameVersion)
  url.searchParams.set('pageSize', '24')
  url.searchParams.set('sortField', '2')
  url.searchParams.set('sortOrder', 'desc')
  const loaderType = curseForgeLoaderType(params.loader)
  if (loaderType !== undefined) url.searchParams.set('modLoaderType', String(loaderType))

  const response = await fetchJson<CurseForgeSearchResponse>(url.toString(), {
    headers: { 'x-api-key': apiKey }
  })
  return (response.data ?? []).map((mod) => ({
    id: String(mod.id),
    source: 'curseforge',
    slug: mod.slug,
    name: mod.name,
    summary: mod.summary,
    author: mod.authors?.map((author) => author.name).join(', ') ?? t('Неизвестно'),
    downloads: mod.downloadCount,
    iconUrl: mod.logo?.thumbnailUrl,
    categories: (mod.categories ?? []).map((category) => category.name).slice(0, 6)
  }))
}

async function projectFileNames(
  instanceId: string,
  source: 'modrinth' | 'curseforge',
  projectId: string
): Promise<string[]> {
  const metadata = await readModMetadata(instanceId)
  return metadata
    .filter((entry) => entry.source === source && entry.projectId === projectId)
    .map((entry) => entry.filename)
}

/** После смены версии старый .jar (включая .disabled) больше не нужен. */
async function removeReplacedProjectFiles(
  instanceId: string,
  filenames: string[],
  keepFilename: string
): Promise<void> {
  const dir = modsFolder(instanceId)
  for (const filename of filenames) {
    if (filename.toLowerCase() === keepFilename.toLowerCase()) continue
    for (const candidate of [filename, `${filename}.disabled`, `${filename}.deactivated`]) {
      await fs.promises.rm(path.join(dir, candidate), { force: true })
    }
  }
}

export async function installMod(input: ModInstallInput): Promise<InstalledMod> {
  const instance = await readInstance(input.instanceId)
  const previousFiles = input.versionId
    ? await projectFileNames(input.instanceId, input.source, input.projectId)
    : []

  const resolved = await resolveTargetFile(input)
  const dependencies = input.withDependencies
    ? await resolveDependencies(instance, resolved, input.loader, input.gameVersion)
    : []

  const installed = await downloadMod(resolved.url, resolved.filename, input.instanceId, {
    source: input.source,
    projectId: input.projectId,
    versionId: resolved.versionId,
    version: resolved.version,
    name: input.name
  })

  if (previousFiles.length) {
    await removeReplacedProjectFiles(input.instanceId, previousFiles, installed.filename)
  }

  await downloadDependencies(input.instanceId, dependencies)

  return installed
}

export async function checkModUpdates(instanceId: string): Promise<ModUpdateStatus[]> {
  const instance = await readInstance(instanceId)
  const metadata = await readModMetadata(instanceId)

  const checks = metadata
    .filter((entry) => entry.source !== 'manual' && Boolean(entry.projectId))
    .map(async (entry): Promise<ModUpdateStatus | null> => {
      const dir = modsFolder(instanceId)
      const candidates = [
        entry.filename,
        `${entry.filename}.disabled`,
        `${entry.filename}.deactivated`
      ]
      let actual: string | undefined
      for (const candidate of candidates) {
        try {
          await fs.promises.access(path.join(dir, candidate))
          actual = candidate
          break
        } catch {
          // try next variant
        }
      }
      if (!actual) return null

      const base = {
        filename: actual,
        name: entry.name,
        currentVersion: entry.version
      }

      try {
        const resolved =
          entry.source === 'curseforge'
            ? await resolveCurseForgeFile(instance.loader, instance.mcVersion, entry.projectId as string)
            : await resolveModrinthFile(
                instance.loader,
                instance.mcVersion,
                entry.projectId as string,
                entry.name || entry.filename
              )
        const updateAvailable = entry.versionId
          ? resolved.versionId !== entry.versionId
          : resolved.version !== entry.version
        return {
          ...base,
          latestVersion: resolved.version,
          updateAvailable
        }
      } catch (error) {
        return {
          ...base,
          updateAvailable: false,
          error: (error as Error).message
        }
      }
    })

  const results = await Promise.all(checks)
  return results.filter((entry): entry is ModUpdateStatus => entry !== null)
}

export async function updateMod(
  instanceId: string,
  filename: string,
  withDependencies = false
): Promise<InstalledMod> {
  const instance = await readInstance(instanceId)
  const base = baseModFilename(filename)
  const metadata = await readModMetadata(instanceId)
  const entry = metadata.find(
    (candidate) => candidate.filename.toLowerCase() === base.toLowerCase()
  )
  if (!entry?.projectId || entry.source === 'manual') {
    throw new Error(
      t('NO_SOURCE:Для этого файла нет данных об источнике — обновите его вручную')
    )
  }

  const resolved = await resolveUpdateTarget(instance, entry)
  const dependencies = withDependencies
    ? await resolveDependencies(instance, resolved, instance.loader, instance.mcVersion)
    : []

  const updated = await downloadMod(resolved.url, resolved.filename, instanceId, {
    source: entry.source,
    projectId: entry.projectId,
    versionId: resolved.versionId,
    version: resolved.version,
    name: entry.name
  })

  if (filename.toLowerCase() !== updated.filename.toLowerCase()) {
    await fs.promises
      .rm(path.join(modsFolder(instanceId), filename), { force: true })
      .catch(() => undefined)
  }

  await downloadDependencies(instanceId, dependencies)

  return updated
}

export { MODRINTH_API, CURSEFORGE_API }
