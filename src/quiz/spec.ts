import { z } from 'zod'

/**
 * The LiteJam Quiz Spec v1.1 wire format and its scoring rules
 * (`.dev/.quiz-spec/quiz_spec.md`).
 *
 * A quiz is a JSON file uploaded as a media item, not an API resource — so this
 * module is the only contract we have for it. It is deliberately strict about
 * `type`, `engine` and `orderBy`: unlike `mediaType` in the learn API (parsed
 * loosely so one unknown value can't reject a whole list), a question whose type
 * we don't know is neither playable nor editable, and loading a quiz *partly*
 * and then saving it back would silently drop the parts that didn't parse.
 *
 * The authoritative scorer is the Dart `litejam_quiz_controller`. Everything
 * here follows the written spec exactly, including where that means keeping
 * floating-point quirks — see `roundFraction`.
 */

export const QUIZ_QUESTION_TYPES = [
  'singleChoice',
  'multipleChoice',
  'trueFalse',
  'text',
] as const
export type QuizQuestionType = (typeof QUIZ_QUESTION_TYPES)[number]

export const QUIZ_ENGINES = ['TRUE_ALL', 'SOME', 'SOME_CEIL', 'SOME_FLOOR', 'TEXT_EXACT'] as const
export type QuizEngine = (typeof QUIZ_ENGINES)[number]

export const QUIZ_ORDER_BY = ['asc', 'desc', 'random'] as const
export type QuizOrderBy = (typeof QUIZ_ORDER_BY)[number]

/** At least one field must be set, but that is not enforced on read: refusing a
 * file the Dart player accepts would be worse than rendering an empty prompt. */
const quizContentSchema = z
  .object({
    text: z.string().optional(),
    imageUrl: z.string().optional(),
    videoUrl: z.string().optional(),
    audioUrl: z.string().optional(),
  })
  .loose()

const quizOptionSchema = z.object({ id: z.number(), content: quizContentSchema }).loose()

const quizWeightedOptionSchema = z.object({ id: z.number(), percen: z.number() }).loose()

const quizAnswerSchema = z
  .object({ correctText: z.string(), caseSensitive: z.boolean().optional() })
  .loose()

const quizQuestionSchema = z
  .object({
    version: z.string(),
    id: z.number(),
    type: z.enum(QUIZ_QUESTION_TYPES),
    prompt: quizContentSchema,
    points: z.object({ value: z.number(), engine: z.enum(QUIZ_ENGINES) }).loose(),
    orderBy: z.enum(QUIZ_ORDER_BY).optional(),
    seed: z.number().optional(),
    options: z.array(quizOptionSchema).optional(),
    correct: z.array(quizWeightedOptionSchema).optional(),
    answer: quizAnswerSchema.optional(),
  })
  .loose()

export const quizSpecSchema = z
  .object({
    // The Dart parser accepts ^1. and throws otherwise.
    version: z.string().refine((version) => version.startsWith('1.')),
    id: z.string().optional(),
    title: z.string().optional(),
    orderBy: z.enum(QUIZ_ORDER_BY).optional(),
    seed: z.number().optional(),
    questions: z.array(quizQuestionSchema),
  })
  .loose()

export type QuizContent = z.infer<typeof quizContentSchema>
export type QuizOption = z.infer<typeof quizOptionSchema>
export type QuizQuestion = z.infer<typeof quizQuestionSchema>
export type QuizSpec = z.infer<typeof quizSpecSchema>

/** `null` when the value isn't a quiz. Every path from untrusted JSON must come
 * through here — a cast would let `any` through unchecked. */
export function parseQuizSpec(input: unknown): QuizSpec | null {
  const result = quizSpecSchema.safeParse(input)
  return result.success ? result.data : null
}

export function parseQuizSpecJson(text: string): QuizSpec | null {
  try {
    return parseQuizSpec(JSON.parse(text))
  } catch {
    return null
  }
}

export function isChoiceType(type: QuizQuestionType): boolean {
  return type !== 'text'
}

/**
 * The PRNG the spec pins for seeded shuffles, so a seeded quiz comes out in the
 * same order here, in the Flutter app and in the Dart player. Copied verbatim —
 * any tidying of the bit operations changes the stream.
 */
export function mulberry32(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Order a list per the spec. Questions default to `asc`, options to `random`,
 * so the fallback is the caller's to pass.
 *
 * NOTE: Fisher–Yates walked backwards, which is what the spec writes down. The
 * forward variant consumes the same random numbers in a different order and
 * yields a different permutation for the same seed; this has not been diffed
 * against the Dart implementation.
 */
export function orderList<T extends { id: number }>(
  list: T[],
  orderBy: QuizOrderBy | undefined,
  fallback: QuizOrderBy,
  seed?: number,
): T[] {
  const mode = orderBy ?? fallback
  const ordered = [...list]

  if (mode === 'random') {
    // `seed` of 0 is a legal seed, so this cannot be a truthiness check.
    const random = seed != null && Number.isFinite(seed) ? mulberry32(seed) : Math.random
    for (let i = ordered.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1))
      const swap = ordered[i]
      ordered[i] = ordered[j]
      ordered[j] = swap
    }
    return ordered
  }

  ordered.sort((a, b) => (mode === 'desc' ? b.id - a.id : a.id - b.id))
  return ordered
}

export interface QuizResponse {
  selected: number[]
  text: string
}

function clampFraction(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/**
 * Round a fraction to 2 decimals for SOME_CEIL / SOME_FLOOR.
 *
 * Written as the spec writes it, floating point and all: `0.07 * 100` is
 * 7.000000000000001, so a ceil turns 0.07 into 0.08. Correcting that here would
 * make this preview disagree with the Dart scorer, which is the thing learners
 * are actually graded by.
 */
function roundFraction(fraction: number, direction: 'ceil' | 'floor'): number {
  const scaled = fraction * 100
  return (direction === 'ceil' ? Math.ceil(scaled) : Math.floor(scaled)) / 100
}

/** The fraction of full marks a response earns, in [0, 1]. */
export function scoreQuestion(question: QuizQuestion, response: QuizResponse): number {
  const engine = question.points.engine

  if (engine === 'TEXT_EXACT') {
    const answer = question.answer
    // A choice question mislabelled TEXT_EXACT scores 0 rather than throwing.
    if (!answer) return 0
    const given = response.text.trim()
    const expected = answer.correctText.trim()
    if (answer.caseSensitive) return given === expected ? 1 : 0
    // Not toLocaleLowerCase: Dart's toLowerCase is locale-invariant, and a
    // Turkish admin locale would otherwise disagree about "I".
    return given.toLowerCase() === expected.toLowerCase() ? 1 : 0
  }

  const correct = new Map<number, number>()
  for (const entry of question.correct ?? []) correct.set(entry.id, entry.percen)
  // Without this, avgCorrectWeight is NaN and poisons the whole total.
  if (correct.size === 0) return 0

  // Deduped first: a repeated id would double-count in both sums below.
  const picked = new Set(response.selected)
  let hit = 0
  let wrongCount = 0
  for (const id of picked) {
    const percen = correct.get(id)
    if (percen === undefined) wrongCount += 1
    else hit += percen
  }

  let fullSum = 0
  for (const percen of correct.values()) fullSum += percen
  const avgCorrectWeight = fullSum / correct.size

  if (engine === 'TRUE_ALL') {
    // Both directions: checking only that every pick is correct would pass a
    // subset, which is exactly what all-or-nothing is meant to punish.
    const exact =
      picked.size === correct.size && [...picked].every((id) => correct.has(id))
    // Ceil rather than a flat 1: an all-zero `correct` is worth nothing.
    return exact ? clampFraction(Math.ceil(fullSum)) : 0
  }

  // Each wrong pick costs the average correct weight, floored at zero.
  const some = clampFraction(hit - wrongCount * avgCorrectWeight)
  if (engine === 'SOME_CEIL') return roundFraction(some, 'ceil')
  if (engine === 'SOME_FLOOR') return roundFraction(some, 'floor')
  return some
}

export function maxScore(spec: QuizSpec): number {
  return spec.questions.reduce((total, question) => total + question.points.value, 0)
}
