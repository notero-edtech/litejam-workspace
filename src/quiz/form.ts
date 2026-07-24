import type { TFunction } from 'i18next'

import {
  isChoiceType,
  type QuizContent,
  type QuizEngine,
  type QuizOrderBy,
  type QuizQuestionType,
  type QuizSpec,
} from './spec'

/**
 * The quiz editor's own model, and the pure transforms between it and the wire
 * format (`.dev/media-item-spec.md` §6).
 *
 * It differs from the spec on purpose: prompt media live in flat strings so they
 * can back text inputs, weights are keyed by the option's position, and every
 * question and option carries a `key` that never reaches the file — React needs
 * a stable identity per row, and the array index is not one (delete the first
 * question and every card below it would inherit the wrong caret, focus and
 * open/closed state).
 *
 * Ids in the file are the array positions. The spec only asks for uniqueness,
 * and positions make add/remove trivial — the cost is that editing a quiz whose
 * ids were 10, 20, 30 renumbers them to 0, 1, 2, with `correct[].id` remapped to
 * match. Agreed as acceptable: nothing outside the file references these ids.
 */

export interface QuizOptionForm {
  key: string
  text: string
}

export interface QuestionForm {
  key: string
  type: QuizQuestionType
  promptText: string
  promptImageUrl: string
  promptVideoUrl: string
  promptAudioUrl: string
  showPromptMedia: boolean
  pointsValue: number
  engine: QuizEngine
  /** Order of this question's options; the spec defaults it to `random`. */
  orderBy: QuizOrderBy
  /** Kept as text so the field can be empty, which means "don't send a seed". */
  seed: string
  options: QuizOptionForm[]
  /** Positions of the correct options, not their ids. */
  correctIds: number[]
  /** Weight per correct position (multipleChoice only). */
  percens: Record<number, number>
  correctText: string
  caseSensitive: boolean
}

export interface QuizMetaForm {
  quizId: string
  title: string
  orderBy: QuizOrderBy
  seed: string
}

/** Engines each question type may use; the first is the default. */
export const ENGINES: Record<QuizQuestionType, QuizEngine[]> = {
  singleChoice: ['TRUE_ALL'],
  multipleChoice: ['SOME', 'SOME_CEIL', 'SOME_FLOOR', 'TRUE_ALL'],
  trueFalse: ['TRUE_ALL'],
  text: ['TEXT_EXACT'],
}

export const EMPTY_META: QuizMetaForm = { quizId: '', title: '', orderBy: 'asc', seed: '' }

/**
 * True/false answers are quiz *content*, shown to learners, so they are not
 * translated — the admin's interface language must not leak into the file.
 */
const TRUE_FALSE_TEXTS = ['True', 'False']

let keyCounter = 0

/** Only ever called from event handlers and effects — never during render. */
function nextKey(): string {
  keyCounter += 1
  return `k${keyCounter}`
}

function emptyOption(text = ''): QuizOptionForm {
  return { key: nextKey(), text }
}

export function emptyQuestion(): QuestionForm {
  return {
    key: nextKey(),
    type: 'singleChoice',
    promptText: '',
    promptImageUrl: '',
    promptVideoUrl: '',
    promptAudioUrl: '',
    showPromptMedia: false,
    pointsValue: 1,
    engine: ENGINES.singleChoice[0],
    orderBy: 'random',
    seed: '',
    options: [emptyOption(), emptyOption()],
    correctIds: [],
    percens: {},
    correctText: '',
    caseSensitive: false,
  }
}

/** `""` means "no seed"; 0 is a perfectly good seed and must survive. */
export function parseSeed(value: string): number | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const parsed = Number.parseInt(trimmed, 10)
  return Number.isNaN(parsed) ? undefined : parsed
}

/**
 * Split full marks evenly across the correct options, three decimals, with the
 * last one absorbing the remainder: 0.333 / 0.333 / 0.334.
 *
 * Sorted first because `buildSpec` emits `correct` in ascending order — split by
 * click order instead and the remainder would show on a different option in the
 * form than in the file. An empty selection returns nothing: 1000/0 is Infinity,
 * and the NaN that follows would reach the file and be rejected.
 */
export function splitPercens(indices: number[]): Record<number, number> {
  const sorted = [...indices].sort((a, b) => a - b)
  if (sorted.length === 0) return {}

  const base = Math.floor(1000 / sorted.length) / 1000
  const last = Math.round((1 - base * (sorted.length - 1)) * 1000) / 1000

  const percens: Record<number, number> = {}
  sorted.forEach((index, position) => {
    percens[index] = position === sorted.length - 1 ? last : base
  })
  return percens
}

/** Weights for the non-multipleChoice types, where the single answer is worth all of it. */
function fullPercens(indices: number[]): Record<number, number> {
  const percens: Record<number, number> = {}
  for (const index of indices) percens[index] = 1
  return percens
}

export function applyType(question: QuestionForm, type: QuizQuestionType): QuestionForm {
  let options = question.options

  if (type === 'trueFalse') {
    options = TRUE_FALSE_TEXTS.map((text, index) => ({
      key: question.options[index]?.key ?? nextKey(),
      text,
    }))
  } else if (isChoiceType(type)) {
    options = [...question.options]
    while (options.length < 2) options.push(emptyOption())
  }
  // Switching to `text` keeps the options: they are dropped from the file
  // anyway, and a mis-click shouldn't throw away what was typed.

  return {
    ...question,
    type,
    engine: ENGINES[type][0],
    options,
    // The old marks cannot survive: three correct options are not
    // representable as a single choice, and truncating would edit silently.
    correctIds: [],
    percens: {},
  }
}

export function toggleCorrect(question: QuestionForm, index: number): QuestionForm {
  if (question.type !== 'multipleChoice') {
    return { ...question, correctIds: [index], percens: { [index]: 1 } }
  }

  const correctIds = question.correctIds.includes(index)
    ? question.correctIds.filter((current) => current !== index)
    : [...question.correctIds, index].sort((a, b) => a - b)

  // Any change re-splits, so hand-tuned weights are lost — the UI says so.
  return { ...question, correctIds, percens: splitPercens(correctIds) }
}

export function setPercen(question: QuestionForm, index: number, value: number): QuestionForm {
  return { ...question, percens: { ...question.percens, [index]: value } }
}

export function addOption(question: QuestionForm): QuestionForm {
  return { ...question, options: [...question.options, emptyOption()] }
}

/** Removing an option shifts every mark after it down one. */
export function removeOption(question: QuestionForm, index: number): QuestionForm {
  const options = question.options.filter((_, position) => position !== index)
  const correctIds = question.correctIds
    .filter((current) => current !== index)
    .map((current) => (current > index ? current - 1 : current))

  return {
    ...question,
    options,
    correctIds,
    // Rebuilt rather than shifted key by key, which is where this goes wrong.
    percens: question.type === 'multipleChoice' ? splitPercens(correctIds) : fullPercens(correctIds),
  }
}

/** Only non-empty fields: the spec treats an empty Content as invalid. */
function promptOf(question: QuestionForm): QuizContent {
  const content: QuizContent = {}
  if (question.promptText.trim()) content.text = question.promptText.trim()
  if (question.promptImageUrl.trim()) content.imageUrl = question.promptImageUrl.trim()
  if (question.promptVideoUrl.trim()) content.videoUrl = question.promptVideoUrl.trim()
  if (question.promptAudioUrl.trim()) content.audioUrl = question.promptAudioUrl.trim()
  return content
}

export function buildSpec(meta: QuizMetaForm, questions: QuestionForm[]): QuizSpec {
  const quizId = meta.quizId.trim()
  const title = meta.title.trim()
  const seed = parseSeed(meta.seed)

  return {
    version: '1.1',
    ...(quizId ? { id: quizId } : {}),
    ...(title ? { title } : {}),
    orderBy: meta.orderBy,
    ...(seed === undefined ? {} : { seed }),
    questions: questions.map((question, index) => {
      const questionSeed = parseSeed(question.seed)
      const base = {
        version: '1.0',
        id: index,
        type: question.type,
        prompt: promptOf(question),
        points: { value: question.pointsValue, engine: question.engine },
        orderBy: question.orderBy,
        ...(questionSeed === undefined ? {} : { seed: questionSeed }),
      }

      // A text question carries `answer` and never options/correct, and the
      // choice types the other way round.
      if (!isChoiceType(question.type)) {
        return {
          ...base,
          answer: {
            correctText: question.correctText.trim(),
            caseSensitive: question.caseSensitive,
          },
        }
      }

      return {
        ...base,
        options: question.options.map((option, position) => ({
          id: position,
          content: { text: option.text.trim() },
        })),
        correct: [...question.correctIds]
          .sort((a, b) => a - b)
          .map((position) => ({
            id: position,
            percen: question.type === 'multipleChoice' ? (question.percens[position] ?? 0) : 1,
          })),
      }
    }),
  }
}

export function loadSpec(spec: QuizSpec): { meta: QuizMetaForm; questions: QuestionForm[] } {
  const meta: QuizMetaForm = {
    quizId: spec.id ?? '',
    title: spec.title ?? '',
    orderBy: spec.orderBy ?? 'asc',
    seed: spec.seed == null ? '' : String(spec.seed),
  }

  const questions = [...spec.questions]
    .sort((a, b) => a.id - b.id)
    .map((question): QuestionForm => {
      const engines = ENGINES[question.type]
      const options = [...(question.options ?? [])].sort((a, b) => a.id - b.id)
      const positionOf = new Map(options.map((option, position) => [option.id, position]))

      const correctIds: number[] = []
      const percens: Record<number, number> = {}
      for (const entry of question.correct ?? []) {
        const position = positionOf.get(entry.id)
        // A `correct` entry pointing at no option. `strict` is off, so the
        // compiler thinks this is always a number — without the guard it
        // becomes NaN in the form and a phantom checked box.
        if (position === undefined) continue
        correctIds.push(position)
        percens[position] = entry.percen
      }
      correctIds.sort((a, b) => a - b)

      const prompt = question.prompt ?? {}
      return {
        key: nextKey(),
        type: question.type,
        promptText: prompt.text ?? '',
        promptImageUrl: prompt.imageUrl ?? '',
        promptVideoUrl: prompt.videoUrl ?? '',
        promptAudioUrl: prompt.audioUrl ?? '',
        showPromptMedia: Boolean(prompt.imageUrl || prompt.videoUrl || prompt.audioUrl),
        pointsValue: question.points.value,
        engine: engines.includes(question.points.engine) ? question.points.engine : engines[0],
        orderBy: question.orderBy ?? 'random',
        seed: question.seed == null ? '' : String(question.seed),
        options: options.map((option) => ({ key: nextKey(), text: option.content.text ?? '' })),
        correctIds,
        percens,
        correctText: question.answer?.correctText ?? '',
        caseSensitive: question.answer?.caseSensitive ?? false,
      }
    })

  return { meta, questions }
}

/**
 * The first problem found, or `null`. One ordered string rather than per-field
 * errors, because that is what the form shows above the builder.
 *
 * Question numbers are 1-based here and on the cards; the id written to the file
 * stays 0-based.
 */
export function validateQuestions(questions: QuestionForm[], t: TFunction): string | null {
  if (questions.length === 0) return t('quiz.errorNoQuestions')

  for (const [index, question] of questions.entries()) {
    const n = index + 1

    const hasPrompt =
      question.promptText.trim() ||
      question.promptImageUrl.trim() ||
      question.promptVideoUrl.trim() ||
      question.promptAudioUrl.trim()
    if (!hasPrompt) return t('quiz.errorPrompt', { n })

    if (!Number.isInteger(question.pointsValue) || question.pointsValue < 1) {
      return t('quiz.errorPoints', { n })
    }

    if (isChoiceType(question.type)) {
      if (question.options.length < 2) return t('quiz.errorMinOptions', { n })
      if (question.options.some((option) => !option.text.trim())) {
        return t('quiz.errorOptionText', { n })
      }
      if (question.correctIds.length === 0) return t('quiz.errorMarkCorrect', { n })
    } else if (!question.correctText.trim()) {
      return t('quiz.errorAnswerText', { n })
    }
  }

  return null
}

/**
 * `<media name>.<media type>.json`, with path separators and control characters
 * dropped — the name is free text typed by an admin.
 */
export function quizFileName(name: string, mediaType: string): string {
  const safe =
    [...name.trim()]
      .filter((character) => character >= ' ' && character !== '/' && character !== '\\')
      .join('')
      .trim() || 'quiz'
  return `${safe}.${mediaType.toLowerCase()}.json`
}
