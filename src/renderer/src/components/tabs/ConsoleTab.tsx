import { useEffect, useRef } from 'react'
import { Eraser, TerminalSquare } from 'lucide-react'
import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import type { Instance, InstanceStatus } from '@shared/types'
import { translate } from '@shared/i18n'
import { getLocale } from '../../lib/locale'
import { useLauncher } from '../../state/LauncherContext'

const THEME = {
  background: '#05080d',
  foreground: '#c7d2e0',
  cursor: '#4ade80',
  cursorAccent: '#05080d',
  selectionBackground: 'rgba(74, 222, 128, 0.22)',
  black: '#1b2330',
  red: '#f87171',
  green: '#4ade80',
  yellow: '#fbbf24',
  blue: '#60a5fa',
  magenta: '#c084fc',
  cyan: '#22d3ee',
  white: '#e2e8f0',
  brightBlack: '#64748b',
  brightRed: '#fca5a5',
  brightGreen: '#86efac',
  brightYellow: '#fde68a',
  brightBlue: '#93c5fd',
  brightMagenta: '#d8b4fe',
  brightCyan: '#67e8f9',
  brightWhite: '#f8fafc'
}

export function ConsoleTab({
  instance,
  active,
  status
}: {
  instance: Instance
  active: boolean
  status: InstanceStatus
}): JSX.Element {
  const { t } = useLauncher()
  const containerRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<Terminal | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const live = status === 'running' || status === 'starting'

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const terminal = new Terminal({
      theme: THEME,
      fontFamily: '"JetBrains Mono", "Cascadia Code", Consolas, "Courier New", monospace',
      fontSize: 12.5,
      lineHeight: 1.3,
      cursorBlink: false,
      cursorStyle: 'bar',
      scrollback: 8000,
      convertEol: false,
      allowTransparency: true,
      allowProposedApi: true,
      disableStdin: true
    })
    const fitAddon = new FitAddon()
    terminal.loadAddon(fitAddon)
    terminal.open(container)
    terminalRef.current = terminal
    fitRef.current = fitAddon

    terminal.write(
      `\u001b[38;5;114mClientCraft\u001b[0m \u001b[90m·\u001b[0m \u001b[1m${instance.name}\u001b[0m \u001b[90m·\u001b[0m ${instance.loader} ${instance.mcVersion}\r\n`
    )
    terminal.write(
      `\u001b[90m${translate(
        getLocale(),
        'Логи игры (stdout/stderr). Игра выводит сюда журнал запуска и сообщения клиента.'
      )}\u001b[0m\r\n\r\n`
    )

    const unsubscribe = window.api.events.onGameOutput((event) => {
      if (event.instanceId !== instance.id) return
      terminal.write(event.data)
    })

    const fit = (): void => {
      const element = containerRef.current
      if (!element || element.clientWidth === 0 || element.clientHeight === 0) return
      try {
        fitAddon.fit()
      } catch {
        // terminal may be disposed
      }
    }

    const observer = new ResizeObserver(() => fit())
    observer.observe(container)
    const frame = requestAnimationFrame(fit)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      unsubscribe()
      terminal.dispose()
      terminalRef.current = null
      fitRef.current = null
    }
  }, [instance.id, instance.loader, instance.mcVersion, instance.name])

  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => {
      const terminal = terminalRef.current
      const container = containerRef.current
      if (!terminal || !container) return
      if (container.clientWidth > 0) {
        try {
          fitRef.current?.fit()
        } catch {
          // ignore
        }
        terminal.scrollToBottom()
      }
    }, 40)
    return () => window.clearTimeout(timer)
  }, [active])

  return (
    <div className="console-shell flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-white/[0.06] px-3">
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
          <TerminalSquare className="h-3.5 w-3.5 text-accent/70" />
          stdout / stderr
          <span
            className={`ml-1 h-1.5 w-1.5 rounded-full ${
              live ? 'bg-accent animate-pulseglow' : 'bg-slate-600'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            terminalRef.current?.clear()
            terminalRef.current?.scrollToBottom()
          }}
          className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-200"
        >
          <Eraser className="h-3 w-3" />
          {t('Очистить')}
        </button>
      </div>

      <div ref={containerRef} className="min-h-0 flex-1 overflow-hidden" />

      <div className="flex shrink-0 items-center gap-2 border-t border-white/[0.06] bg-ink-900/60 px-3 py-2 text-[11px] text-slate-500">
        <span
          className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-accent animate-pulseglow' : 'bg-slate-600'}`}
        />
        {status === 'starting'
          ? t('Подготовка и запуск…')
          : live
            ? t('Игра запущена')
            : status === 'stopping'
              ? t('Остановка…')
              : t('Игра не запущена')}
      </div>
    </div>
  )
}
