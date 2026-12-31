import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type {
  GameOutputEvent,
  Instance,
  InstanceStatus,
  InstanceStatusInfo,
  MetricsSnapshot
} from '@shared/types'
import { broadcast } from './events'
import { t } from './i18n'
import { PATHS, instanceDir } from './paths'
import { readInstance, markPlayed } from './instance-manager'
import { resolveJava } from './java'
import { prepareLaunch } from './game'
import { getLaunchAccount } from './accounts'
import { ProcessSampler } from './metrics'

interface ManagedInstance {
  child: ChildProcessWithoutNullStreams
  instance: Instance
  startedAt: number
  status: InstanceStatus
  stopping: boolean
  finalized: boolean
  sampler: ProcessSampler
  metricsTimer?: NodeJS.Timeout
  logStream?: fs.WriteStream
}

const running = new Map<string, ManagedInstance>()
const states = new Map<string, InstanceStatusInfo>()

function emitStatus(info: InstanceStatusInfo): void {
  states.set(info.id, info)
  broadcast('instance:status', info)
}

function emitOutput(instanceId: string, data: string, stream: GameOutputEvent['stream'] = 'system'): void {
  broadcast('game:output', { instanceId, data, stream } satisfies GameOutputEvent)
}

function systemLine(instanceId: string, message: string): void {
  emitOutput(instanceId, `\u001b[36m[ClientCraft]\u001b[0m ${message}\r\n`)
}

export function getStatus(id: string): InstanceStatusInfo | undefined {
  return states.get(id)
}

export function getStatuses(): InstanceStatusInfo[] {
  return [...states.values()]
}

function terminateProcess(managed: ManagedInstance): void {
  const { child } = managed
  if (!child.pid) return
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true })
    } else {
      child.kill('SIGTERM')
      setTimeout(() => {
        try {
          child.kill('SIGKILL')
        } catch {
          // already gone
        }
      }, 5000).unref()
    }
  } catch {
    // process already exited
  }
}

export async function startInstance(id: string): Promise<void> {
  const existing = running.get(id)
  if (existing && (existing.status === 'running' || existing.status === 'starting')) return

  const instance = await readInstance(id)
  const account = await getLaunchAccount()

  emitStatus({ id, status: 'starting', startedAt: Date.now() })
  systemLine(id, t('Подготовка сборки «{name}»…', { name: instance.name }))

  let javaRuntime
  try {
    javaRuntime = await resolveJava(
      instance.loader,
      instance.mcVersion,
      instance.javaPath,
      (message, percent) => {
        broadcast('progress', { scope: 'java', message, percent, instanceId: id })
        if (/не найдена|Загружаем|Скачивание|not found|Downloading|Searching/i.test(message)) {
          systemLine(id, message)
        }
      }
    )
  } catch (error) {
    const message = (error as Error).message
    emitStatus({ id, status: 'crashed', error: message })
    systemLine(id, message)
    throw error
  }

  systemLine(id, `Java ${javaRuntime.major} (${javaRuntime.vendor}) — ${javaRuntime.path}`)
  systemLine(
    id,
    t('Запуск: {loader} {version}, память {min}–{max} МБ', {
      loader: instance.loader,
      version: instance.mcVersion,
      min: instance.memoryMinMb,
      max: instance.memoryMaxMb
    })
  )

  let prepared
  try {
    prepared = await prepareLaunch(instance, javaRuntime.path, account, (message, percent) => {
      broadcast('progress', { scope: 'download', message, percent, instanceId: id })
    })
  } catch (error) {
    const message = (error as Error).message
    emitStatus({ id, status: 'crashed', error: message })
    systemLine(id, message)
    throw error
  }

  let child: ChildProcessWithoutNullStreams
  try {
    child = spawn(prepared.command, prepared.args, {
      cwd: prepared.cwd,
      windowsHide: false,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        JAVA_HOME: path.dirname(path.dirname(javaRuntime.path))
      }
    })
  } catch (error) {
    const message = t('Не удалось запустить Java: {error}', { error: (error as Error).message })
    emitStatus({ id, status: 'crashed', error: message })
    systemLine(id, message)
    throw error
  }

  let logStream: fs.WriteStream | undefined
  try {
    fs.mkdirSync(PATHS.logs, { recursive: true })
    logStream = fs.createWriteStream(path.join(PATHS.logs, `${id}.log`), { flags: 'a' })
    logStream.write(`\n===== ${new Date().toISOString()} ${instance.name} (${instance.mcVersion}) =====\n`)
  } catch {
    logStream = undefined
  }

  const managed: ManagedInstance = {
    child,
    instance,
    startedAt: Date.now(),
    status: 'running',
    stopping: false,
    finalized: false,
    sampler: new ProcessSampler(child.pid ?? 0),
    logStream
  }
  running.set(id, managed)

  const handleData = (chunk: Buffer | string, stream: 'stdout' | 'stderr'): void => {
    const text = chunk.toString()
    emitOutput(id, text, stream)
    logStream?.write(text)
  }

  child.stdout.on('data', (chunk) => handleData(chunk, 'stdout'))
  child.stderr.on('data', (chunk) => handleData(chunk, 'stderr'))

  const finalize = (code: number | null, signal: NodeJS.Signals | null): void => {
    if (managed.finalized) return
    managed.finalized = true
    if (managed.metricsTimer) clearInterval(managed.metricsTimer)
    running.delete(id)

    const crashed = !managed.stopping && code !== 0
    const status: InstanceStatus = crashed ? 'crashed' : 'stopped'
    const suffix = signal
      ? ` ${t('(сигнал {signal})', { signal })}`
      : code !== null
        ? ` ${t('(код {code})', { code })}`
        : ''
    systemLine(
      id,
      crashed
        ? t('Игра аварийно завершилась{suffix}', { suffix })
        : t('Игра закрыта{suffix}', { suffix })
    )
    emitStatus({
      id,
      status,
      exitCode: code,
      startedAt: managed.startedAt,
      error: crashed ? t('Процесс завершился с кодом {code}', { code: code ?? '—' }) : undefined
    })
    logStream?.write(`\n===== stopped ${new Date().toISOString()}${suffix} =====\n`)
    logStream?.end()
  }

  child.on('error', (error) => {
    const message = t('Ошибка процесса: {error}', { error: error.message })
    systemLine(id, message)
    managed.stopping = true
    finalize(null, null)
    emitStatus({ id, status: 'crashed', error: message })
  })
  child.on('close', (code, signal) => finalize(code, signal))

  emitStatus({ id, status: 'running', pid: child.pid, startedAt: managed.startedAt })
  await markPlayed(id).catch(() => undefined)

  let sampling = false
  managed.metricsTimer = setInterval(async () => {
    if (sampling || managed.finalized) return
    sampling = true
    try {
      const sample = await managed.sampler.sample()
      if (sample && !managed.finalized) {
        const snapshot: MetricsSnapshot = {
          instanceId: id,
          pid: child.pid ?? 0,
          cpuPercent: Math.round(sample.cpuPercent * 10) / 10,
          rssMb: Math.round(sample.rssMb * 10) / 10,
          allocatedMb: instance.memoryMaxMb,
          uptimeMs: Date.now() - managed.startedAt,
          timestamp: Date.now()
        }
        broadcast('instance:metrics', snapshot)
      }
    } finally {
      sampling = false
    }
  }, 2000)
}

export async function stopInstance(id: string): Promise<void> {
  const managed = running.get(id)
  if (!managed) return
  if (managed.stopping) return
  managed.stopping = true
  managed.status = 'stopping'
  emitStatus({ id, status: 'stopping', pid: managed.child.pid, startedAt: managed.startedAt })
  systemLine(id, t('Остановка игры…'))
  terminateProcess(managed)
}

export async function killInstance(id: string): Promise<void> {
  const managed = running.get(id)
  if (!managed) return
  managed.stopping = true
  managed.status = 'stopping'
  emitStatus({ id, status: 'stopping', pid: managed.child.pid, startedAt: managed.startedAt })
  terminateProcess(managed)
}

export async function stopAndWait(id: string, timeoutMs = 8000): Promise<void> {
  await killInstance(id)
  const deadline = Date.now() + timeoutMs
  while (running.has(id) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
}

export function killAll(): void {
  for (const managed of running.values()) terminateProcess(managed)
}

export function hasRunningInstances(): boolean {
  return running.size > 0
}

export function forgetInstance(id: string): void {
  states.delete(id)
}

export { instanceDir }
