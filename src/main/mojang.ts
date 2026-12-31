import { readCache, writeCache } from './cache'
import { fetchJson } from './http'
import type { LoaderType } from '@shared/types'

export interface MojangVersionEntry {
  id: string
  type: 'release' | 'snapshot' | 'old_beta' | 'old_alpha'
  url: string
  time: string
  releaseTime: string
}

export interface MojangManifest {
  latest: { release: string; snapshot: string }
  versions: MojangVersionEntry[]
}

export interface MojangRule {
  action: 'allow' | 'disallow'
  os?: { name?: string; version?: string; arch?: string }
  features?: Record<string, boolean>
}

export interface MojangLibraryDownloads {
  artifact?: { path: string; url: string; sha1?: string; size?: number }
  classifiers?: Record<string, { path: string; url: string; sha1?: string; size?: number }>
}

export interface MojangLibrary {
  name: string
  downloads?: MojangLibraryDownloads
  url?: string
  natives?: Record<string, string>
  rules?: MojangRule[]
  extract?: { exclude?: string[] }
  sha1?: string
  size?: number
}

export interface MinecraftVersionJson {
  id: string
  type: string
  inheritsFrom?: string
  mainClass?: string
  javaVersion?: { majorVersion: number; component: string }
  downloads?: {
    client?: { url: string; sha1: string; size: number }
    server?: { url: string; sha1: string; size: number }
  }
  assetIndex?: { id: string; sha1?: string; size?: number; totalSize?: number; url: string }
  assets?: string
  libraries?: MojangLibrary[]
  arguments?: {
    game?: Array<string | Record<string, unknown>>
    jvm?: Array<string | Record<string, unknown>>
  }
  minecraftArguments?: string
  logging?: {
    client?: {
      argument?: string
      file?: { id: string; sha1?: string; size?: number; url: string }
      type?: string
    }
  }
}

const MANIFEST_URL = 'https://launchermeta.mojang.com/mc/game/version_manifest_v2.json'
const MANIFEST_TTL = 30 * 60 * 1000
const VERSION_TTL = 365 * 24 * 60 * 60 * 1000

export async function getManifest(force = false): Promise<MojangManifest> {
  if (!force) {
    const cached = readCache<MojangManifest>('mojang-manifest.json', MANIFEST_TTL)
    if (cached) return cached
  }
  const manifest = await fetchJson<MojangManifest>(MANIFEST_URL)
  writeCache('mojang-manifest.json', manifest)
  return manifest
}

export async function getVersionJson(versionId: string): Promise<MinecraftVersionJson> {
  const cacheName = `version-${versionId}.json`
  const cached = readCache<MinecraftVersionJson>(cacheName, VERSION_TTL)
  if (cached) return cached

  const manifest = await getManifest()
  const entry = manifest.versions.find((version) => version.id === versionId)
  if (!entry) throw new Error(`Minecraft version "${versionId}" was not found in the Mojang manifest`)
  const json = await fetchJson<MinecraftVersionJson>(entry.url)
  writeCache(cacheName, json)
  return json
}

function guessJavaMajor(mcVersion: string): number {
  if (mcVersion.startsWith('1.')) {
    const parts = mcVersion.split('.').map((part) => Number(part))
    const minor = parts[1] ?? 0
    const patch = parts[2] ?? 0
    if (minor <= 16) return 8
    if (minor <= 19) return 17
    if (minor === 20) return patch >= 5 ? 21 : 17
    return 21
  }
  // Minecraft moved to calendar versioning (26.x) and requires Java 25.
  return 25
}

export async function requiredJavaMajor(mcVersion: string): Promise<number> {
  try {
    const json = await getVersionJson(mcVersion)
    if (json.javaVersion?.majorVersion) return json.javaVersion.majorVersion
  } catch {
    // offline / unsupported version — use heuristic below
  }
  return guessJavaMajor(mcVersion)
}

export async function requiredJavaMajorForLoader(
  _loader: LoaderType,
  mcVersion: string
): Promise<number> {
  return requiredJavaMajor(mcVersion)
}
