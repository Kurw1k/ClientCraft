import { AlertTriangle, Package, ShieldAlert } from 'lucide-react'
import type { ModDependencyPlanItem } from '@shared/types'
import { useLauncher } from '../../state/LauncherContext'
import { Button, Modal } from '../ui'

export function DependenciesModal({
  open,
  targetName,
  dependencies,
  action,
  busy = false,
  onAccept,
  onDecline,
  onClose
}: {
  open: boolean
  targetName: string
  dependencies: ModDependencyPlanItem[]
  action: 'install' | 'update' | 'update-all'
  busy?: boolean
  onAccept: () => void
  onDecline: () => void
  onClose: () => void
}): JSX.Element | null {
  const { t } = useLauncher()
  if (!open) return null

  const count = dependencies.length
  const acceptLabel =
    action === 'install'
      ? t('Установить зависимости ({count})', { count })
      : action === 'update'
        ? t('Обновить с зависимостями ({count})', { count })
        : t('Обновить все с зависимостями ({count})', { count })
  const declineLabel =
    action === 'install' ? t('Установить без зависимостей') : t('Обновить без зависимостей')
  const intro =
    action === 'install'
      ? t('Для «{name}» требуются дополнительные моды.', { name: targetName })
      : action === 'update'
        ? t('Для обновления «{name}» требуются дополнительные моды.', { name: targetName })
        : t('Для обновления выбранных модов требуются дополнительные моды.')

  return (
    <Modal
      open
      onClose={onClose}
      closeDisabled={busy}
      width="max-w-xl"
      title={
        <span className="inline-flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          {t('Зависимости модов')}
        </span>
      }
      subtitle={intro}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('Отмена')}
          </Button>
          <Button variant="secondary" onClick={onDecline} disabled={busy}>
            {declineLabel}
          </Button>
          <Button variant="primary" loading={busy} onClick={onAccept}>
            {acceptLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-4 py-3 text-xs text-amber-200/90">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="min-w-0 flex-1 leading-relaxed">
            {t(
              'ClientCraft может установить обязательные зависимости автоматически. Вы вправе отказаться — тогда будет установлен только сам мод, и он может не запуститься.'
            )}
          </p>
        </div>

        <div className="space-y-1.5">
          {dependencies.map((dependency) => (
            <div
              key={`${dependency.source}:${dependency.projectId}`}
              className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-950/40 px-3 py-2.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-slate-500">
                <Package className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <p className="truncate text-xs font-semibold text-slate-100">
                    {dependency.name}
                  </p>
                  <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                    {dependency.version}
                  </span>
                  <span className="chip text-[9px]">
                    {dependency.source === 'modrinth' ? 'Modrinth' : 'CurseForge'}
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[10px] text-slate-600">
                  {dependency.fileName}
                </p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-[10px] leading-relaxed text-slate-600">
          {t('Уже установленные зависимости в список не попадают.')}
        </p>
      </div>
    </Modal>
  )
}
