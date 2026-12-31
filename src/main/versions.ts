import type { LoaderType, VersionInfo } from '@shared/types'
import { readCache, writeCache } from './cache'
import { fetchJson, fetchText } from './http'
import { t } from './i18n'
import { getManifest } from './mojang'
import type { MojangManifest } from './mojang'

export { getManifest, getVersionJson, requiredJavaMajor, requiredJavaMajorForLoader } from './mojang'

const FORGE_MAVEN = 'https://maven.minecraftforge.net/net/minecraftforge/forge'
const NEOFORGE_MAVEN = 'https://maven.neoforged.net/releases/net/neoforged/neoforge'
const FABRIC_META = 'https://meta.fabricmc.net/v2'

const THIRTY_MINUTES = 30 * 60 * 1000
const ONE_HOUR = 60 * 60 * 1000

export const FORGE_MAVEN_BASE = FORGE_MAVEN
export const NEOFORGE_MAVEN_BASE = NEOFORGE_MAVEN
export const FABRIC_META_BASE = FABRIC_META

export interface FabricLoaderEntry {
  loader: { version: string; stable: boolean }
  intermediary?: { version: string }
}

export interface FabricProfile extends Record<string, unknown> {
  id: string
  inheritsFrom: string
  mainClass: string
  libraries?: Array<{ name: string; url?: string }>
}

async function cachedJson<T>(name: string, url: string, ttl: number, refresh = false): Promise<T> {
  if (!refresh) {
    const cached = readCache<T>(name, ttl)
    if (cached) return cached
  }
  const data = await fetchJson<T>(url)
  writeCache(name, data)
  return data
}

async function cachedText(name: string, url: string, ttl: number, refresh = false): Promise<string> {
  if (!refresh) {
    const cached = readCache<string>(name, ttl)
    if (cached) return cached
  }
  const data = await fetchText(url)
  writeCache(name, data)
  return data
}

function xmlVersions(xml: string): string[] {
  const result: string[] = []
  const regex = /<version>([^<]+)<\/version>/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(xml)) !== null) result.push(match[1].trim())
  return result
}

function compareDesc(a: string, b: string): number {
  return b.localeCompare(a, 'en', { numeric: true })
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))]
}

function toVersionInfos(ids: string[], manifest: MojangManifest): VersionInfo[] {
  const meta = new Map(manifest.versions.map((version, index) => [version.id, { version, index }]))
  return unique(ids)
    .map((id) => {
      const entry = meta.get(id)
      return {
        id,
        type: (entry?.version.type ?? 'unknown') as VersionInfo['type'],
        releaseTime: entry?.version.releaseTime,
        label: entry?.version.id
      }
    })
    .sort((a, b) => {
      const ai = meta.get(a.id)?.index ?? Number.MAX_SAFE_INTEGER
      const bi = meta.get(b.id)?.index ?? Number.MAX_SAFE_INTEGER
      if (ai !== bi) return ai - bi
      return compareDesc(a.id, b.id)
    })
}

function forgePairs(versions: string[]): Array<{ mc: string; loader: string; full: string }> {
  const result: Array<{ mc: string; loader: string; full: string }> = []
  for (const full of versions) {
    const match = /^(\d+\.\d+(?:\.\d+)?)-(.+)$/.exec(full)
    if (!match) continue
    if (/mapped|sources|javadoc|userdev|installer|shim/i.test(match[2])) continue
    result.push({ mc: match[1], loader: match[2], full })
  }
  return result
}

export function neoForgeMcVersion(version: string, known: Set<string>): string | null {
  const clean = version.split(/[-+]/)[0]
  const parts = clean.split('.').map((part) => Number(part))
  if (parts.length < 2 || parts.some((part) => !Number.isFinite(part))) return null
  const [major, minor, patch] = parts

  if (major >= 26) {
    const candidate = `${major}.${minor}.${patch || 0}`
    if (known.has(candidate)) return candidate
    const short = `${major}.${minor}`
    return known.has(short) ? short : candidate
  }
  if (major >= 20) {
    const candidate = minor > 0 ? `1.${major}.${minor}` : `1.${major}`
    if (known.has(candidate)) return candidate
    if (candidate.endsWith('.0')) {
      const short = candidate.slice(0, -2)
      if (known.has(short)) return short
    }
    return candidate
  }
  return null
}

async function listFabricGameVersions(refresh = false): Promise<Array<{ version: string; stable: boolean }>> {
  return cachedJson(
    'fabric-game-versions.json',
    `${FABRIC_META}/versions/game`,
    THIRTY_MINUTES,
    refresh
  )
}

export async function listMinecraftVersions(
  loader: LoaderType,
  refresh = false
): Promise<VersionInfo[]> {
  const manifest = await getManifest(refresh)
  const known = new Set(manifest.versions.map((version) => version.id))

  switch (loader) {
    case 'vanilla':
      return toVersionInfos(
        manifest.versions.map((version) => version.id),
        manifest
      )

    case 'fabric': {
      try {
        const game = await listFabricGameVersions(refresh)
        const ids = game.map((entry) => entry.version).filter((id) => known.has(id))
        if (ids.length) return toVersionInfos(ids, manifest)
      } catch {
        // fall back to full manifest below
      }
      return toVersionInfos(
        manifest.versions.map((version) => version.id),
        manifest
      )
    }

    case 'forge': {
      const xml = await cachedText(
        'forge-metadata.xml',
        `${FORGE_MAVEN}/maven-metadata.xml`,
        ONE_HOUR,
        refresh
      )
      const ids = forgePairs(xmlVersions(xml))
        .map((pair) => pair.mc)
        .filter((mc) => known.has(mc))
      return toVersionInfos(ids, manifest)
    }

    case 'neoforge': {
      const xml = await cachedText(
        'neoforge-metadata.xml',
        `${NEOFORGE_MAVEN}/maven-metadata.xml`,
        ONE_HOUR,
        refresh
      )
      const ids = xmlVersions(xml)
        .filter((version) => !/alpha|beta|snapshot|pre-|rc/i.test(version))
        .map((version) => neoForgeMcVersion(version, known))
        .filter((mc): mc is string => Boolean(mc))
      return toVersionInfos(ids, manifest)
    }

    default:
      return []
  }
}

export async function listLoaderBuilds(loader: LoaderType, mcVersion: string): Promise<string[]> {
  switch (loader) {
    case 'fabric': {
      const loaders = await fetchJson<FabricLoaderEntry[]>(
        `${FABRIC_META}/versions/loader/${encodeURIComponent(mcVersion)}`
      )
      return loaders.map((entry) => entry.loader.version)
    }

    case 'forge': {
      const xml = await cachedText(
        'forge-metadata.xml',
        `${FORGE_MAVEN}/maven-metadata.xml`,
        ONE_HOUR
      )
      return forgePairs(xmlVersions(xml))
        .filter((pair) => pair.mc === mcVersion)
        .map((pair) => pair.loader)
        .sort(compareDesc)
    }

    case 'neoforge': {
      const xml = await cachedText(
        'neoforge-metadata.xml',
        `${NEOFORGE_MAVEN}/maven-metadata.xml`,
        ONE_HOUR
      )
      const manifest = await getManifest()
      const known = new Set(manifest.versions.map((version) => version.id))
      return xmlVersions(xml)
        .filter((version) => !/alpha|beta|snapshot|pre-|rc/i.test(version))
        .filter((version) => neoForgeMcVersion(version, known) === mcVersion)
        .sort(compareDesc)
    }

    case 'vanilla':
    default:
      return []
  }
}

/** Стабильный (или первый доступный) загрузчик Fabric для версии Minecraft. */
export async function pickFabricLoader(
  mcVersion: string,
  loaderVersion?: string
): Promise<string> {
  const loaders = await fetchJson<FabricLoaderEntry[]>(
    `${FABRIC_META}/versions/loader/${encodeURIComponent(mcVersion)}`
  )
  if (!Array.isArray(loaders) || loaders.length === 0) {
    throw new Error(t('Fabric не поддерживает Minecraft {version}', { version: mcVersion }))
  }
  if (loaderVersion) {
    const exact = loaders.find((entry) => entry.loader.version === loaderVersion)
    if (exact) return exact.loader.version
  }
  return (loaders.find((entry) => entry.loader.stable) ?? loaders[0]).loader.version
}

export async function fetchFabricProfile(mcVersion: string, loaderVersion: string): Promise<FabricProfile> {
  return fetchJson<FabricProfile>(
    `${FABRIC_META}/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(
      loaderVersion
    )}/profile/json`
  )
}

export function forgeInstallerUrl(mcVersion: string, loaderVersion: string): string {
  const full = `${mcVersion}-${loaderVersion}`
  return `${FORGE_MAVEN}/${full}/forge-${full}-installer.jar`
}

export function neoForgeInstallerUrl(version: string): string {
  return `${NEOFORGE_MAVEN}/${version}/neoforge-${version}-installer.jar`
}

export { FORGE_MAVEN, NEOFORGE_MAVEN, FABRIC_META }
