import { translate, type Language } from '@shared/i18n'
import { getSettings } from './store'

export function t(message: string, params?: Record<string, string | number>): string {
  let language: Language = 'ru'
  try {
    language = getSettings().language
  } catch {
    // Settings may not be available during early shutdown.
  }
  return translate(language, message, params)
}
