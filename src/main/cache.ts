import fs from 'node:fs'
import path from 'node:path'
import { PATHS } from './paths'

interface CacheEntry<T> {
  savedAt: number
  data: T
}

function cachePath(name: string): string {
  return path.join(PATHS.cache, name)
}

export function readCache<T>(name: string, ttlMs: number): T | null {
  try {
    const raw = fs.readFileSync(cachePath(name), 'utf8')
    const entry = JSON.parse(raw) as CacheEntry<T>
    if (!entry || typeof entry.savedAt !== 'number') return null
    if (Date.now() - entry.savedAt > ttlMs) return null
    return entry.data
  } catch {
    return null
  }
}

export function writeCache<T>(name: string, data: T): void {
  try {
    fs.mkdirSync(PATHS.cache, { recursive: true })
    const entry: CacheEntry<T> = { savedAt: Date.now(), data }
    fs.writeFileSync(cachePath(name), JSON.stringify(entry), 'utf8')
  } catch {
    // Cache is best-effort only.
  }
}
