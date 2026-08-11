import dayjs from 'dayjs'
import localizedFormat from 'dayjs/plugin/localizedFormat'
import relativeTime from 'dayjs/plugin/relativeTime'
import 'dayjs/locale/en'
import 'dayjs/locale/th'
import 'dayjs/locale/zh-cn'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './locales/en.json'
import th from './locales/th.json'
import zh from './locales/zh.json'

dayjs.extend(localizedFormat)
// `fromNow()` — the phrasing comes from the dayjs locale loaded above, so it
// follows the language picker along with the date formats.
dayjs.extend(relativeTime)

export const LANGUAGE_KEY = 'app:language'

/** Labels are endonyms — a language picker should read in its own language. */
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'th', label: 'ไทย' },
  { code: 'zh', label: '简体中文' },
] as const

export type LanguageCode = (typeof LANGUAGES)[number]['code']

const CODES = LANGUAGES.map((language) => language.code) as readonly string[]

/** dayjs names Simplified Chinese `zh-cn`; everything else matches ours. */
const DAYJS_LOCALE: Record<string, string> = { en: 'en', th: 'th', zh: 'zh-cn' }

function isSupported(value: string): value is LanguageCode {
  return CODES.includes(value)
}

/** Stored choice, else the first browser language we support, else English. */
function detectLanguage(): LanguageCode {
  const stored = localStorage.getItem(LANGUAGE_KEY)
  if (stored && isSupported(stored)) return stored

  for (const tag of navigator.languages ?? []) {
    const base = tag.toLowerCase().split('-')[0]
    if (isSupported(base)) return base
  }

  return 'en'
}

function applySideEffects(language: LanguageCode): void {
  dayjs.locale(DAYJS_LOCALE[language] ?? 'en')
  // Screen readers and the browser's own font matching both key off this.
  document.documentElement.lang = language
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    th: { translation: th },
    zh: { translation: zh },
  },
  lng: detectLanguage(),
  fallbackLng: 'en',
  // Collapses regional tags: zh-CN and zh-Hans-CN both resolve to `zh`.
  load: 'languageOnly',
  supportedLngs: CODES,
  interpolation: { escapeValue: false },
})

applySideEffects(i18n.language as LanguageCode)

export function setLanguage(language: LanguageCode): void {
  localStorage.setItem(LANGUAGE_KEY, language)
  void i18n.changeLanguage(language)
  applySideEffects(language)
}

export default i18n
