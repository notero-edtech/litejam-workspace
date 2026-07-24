import { useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Center,
  Checkbox,
  Group,
  Image,
  Loader,
  Paper,
  Radio,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { IconAlertTriangle, IconCheck, IconRefresh } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import {
  maxScore,
  orderList,
  parseQuizSpecJson,
  scoreQuestion,
  type QuizContent,
  type QuizOption,
  type QuizQuestion,
  type QuizResponse,
  type QuizSpec,
} from './spec'
import { useQuizSpecFile } from './useQuizSpecFile'

interface QuizPlayerProps {
  /** Takes priority over `fileUrl`. Accepts the parsed spec or its JSON text. */
  spec?: QuizSpec | string | null
  fileUrl?: string | null
}

/** One question with its options already put in play order. */
interface PlayQuestion {
  question: QuizQuestion
  options: QuizOption[]
}

interface Run {
  spec: QuizSpec
  questions: PlayQuestion[]
}

const EMPTY_RESPONSE: QuizResponse = { selected: [], text: '' }

/** Question order defaults to `asc`, option order to `random` — per the spec. */
function buildRun(spec: QuizSpec): Run {
  return {
    spec,
    questions: orderList(spec.questions, spec.orderBy, 'asc', spec.seed).map((question) => ({
      question,
      options: orderList(question.options ?? [], question.orderBy, 'random', question.seed),
    })),
  }
}

/** Raw sums carry float noise; only the displayed value is rounded. */
function formatPoints(value: number): string {
  return String(Math.round(value * 100) / 100)
}

function ContentMedia({ content }: { content: QuizContent }) {
  if (!content.imageUrl && !content.videoUrl && !content.audioUrl) return null
  return (
    <Stack gap="xs" mt="xs">
      {content.imageUrl && <Image src={content.imageUrl} radius="sm" maw="100%" />}
      {content.videoUrl && (
        <video controls src={content.videoUrl} style={{ width: '100%', height: 'auto' }} />
      )}
      {content.audioUrl && <audio controls src={content.audioUrl} style={{ width: '100%' }} />}
    </Stack>
  )
}

/**
 * Play a quiz and score it.
 *
 * In this back office it is a preview tool: an admin checks that the file they
 * built or uploaded actually works. The score is shown and nothing else — the
 * media progress API is deliberately not wired up, since a learner's own
 * progress has no meaning for an operator.
 */
export function QuizPlayer({ spec, fileUrl }: QuizPlayerProps) {
  const { t } = useTranslation()
  // Only fetch when no spec was handed in.
  const file = useQuizSpecFile(spec ? null : fileUrl)

  if (file.isLoading) {
    return (
      <Center py="xl">
        <Loader size="sm" />
      </Center>
    )
  }

  if (file.isError) {
    return (
      <Alert color="red" icon={<IconAlertTriangle size={18} />}>
        {t('quiz.playerLoadFailed')}
      </Alert>
    )
  }

  const source = spec ?? file.data ?? null
  if (!source) {
    return (
      <Text c="dimmed" fz="sm">
        {t('quiz.playerEmpty')}
      </Text>
    )
  }

  return <QuizRun source={source} />
}

/** The state a run starts from: order dealt once, answers blank. */
function initialState(source: QuizSpec | string) {
  const spec = typeof source === 'string' ? parseQuizSpecJson(source) : source
  return {
    source,
    run: spec ? buildRun(spec) : null,
    responses: {} as Record<number, QuizResponse>,
    submitted: false,
  }
}

function QuizRun({ source }: { source: QuizSpec | string }) {
  const { t } = useTranslation()

  // The order is dealt once per spec and kept in state, never derived while
  // rendering — an unseeded quiz would otherwise reshuffle on every click.
  // Re-dealt by comparing the source itself, which is why the parse happens in
  // here: a parsed object would be a new value on every render.
  const [state, setState] = useState(() => initialState(source))
  if (state.source !== source) setState(initialState(source))

  const { run, responses, submitted } = state

  const responseFor = (id: number): QuizResponse => responses[id] ?? EMPTY_RESPONSE

  const update = (id: number, patch: Partial<QuizResponse>) => {
    setState((current) => ({
      ...current,
      responses: {
        ...current.responses,
        [id]: { ...(current.responses[id] ?? EMPTY_RESPONSE), ...patch },
      },
    }))
  }

  if (!run) {
    return (
      <Alert color="red" icon={<IconAlertTriangle size={18} />}>
        {t('quiz.playerLoadFailed')}
      </Alert>
    )
  }

  if (run.questions.length === 0) {
    return (
      <Text c="dimmed" fz="sm">
        {t('quiz.playerEmpty')}
      </Text>
    )
  }

  const fractions = run.questions.map(({ question }) =>
    submitted ? scoreQuestion(question, responseFor(question.id)) : 0,
  )
  const total = run.questions.reduce(
    (sum, { question }, index) => sum + question.points.value * fractions[index],
    0,
  )

  return (
    <Stack gap="md">
      <Text fz="xs" c="dimmed">
        {t('quiz.previewOnly')}
      </Text>

      {run.questions.map(({ question, options }, index) => {
        const response = responseFor(question.id)
        const correctIds = new Set((question.correct ?? []).map((entry) => entry.id))
        const fraction = fractions[index]
        const earned = question.points.value * fraction

        return (
          <Paper key={question.id} p="md" withBorder>
            <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
              <div style={{ minWidth: 0 }}>
                <Text fw={500}>{question.prompt.text}</Text>
                <ContentMedia content={question.prompt} />
              </div>
              <Badge
                flex="0 0 auto"
                variant="light"
                color={
                  !submitted ? 'gray' : fraction >= 1 ? 'teal' : fraction > 0 ? 'yellow' : 'red'
                }
              >
                {submitted
                  ? t('quiz.scoreBadge', {
                      score: formatPoints(earned),
                      max: question.points.value,
                    })
                  : t('quiz.pointsBadge', { count: question.points.value })}
              </Badge>
            </Group>

            <Stack gap="xs" mt="md">
              {question.type === 'text' ? (
                <>
                  <TextInput
                    placeholder={t('quiz.textAnswerPlaceholder')}
                    disabled={submitted}
                    value={response.text}
                    onChange={(event) => update(question.id, { text: event.currentTarget.value })}
                  />
                  {submitted && fraction < 1 && question.answer && (
                    <Text fz="sm" c="teal">
                      {t('quiz.answerReveal', { text: question.answer.correctText })}
                    </Text>
                  )}
                </>
              ) : question.type === 'multipleChoice' ? (
                options.map((option) => {
                  const picked = response.selected.includes(option.id)
                  return (
                    <Checkbox
                      key={option.id}
                      disabled={submitted}
                      checked={picked}
                      color={submitted && correctIds.has(option.id) ? 'teal' : undefined}
                      label={
                        <OptionLabel
                          option={option}
                          state={
                            !submitted
                              ? 'plain'
                              : correctIds.has(option.id)
                                ? 'correct'
                                : picked
                                  ? 'wrong'
                                  : 'plain'
                          }
                        />
                      }
                      onChange={(event) =>
                        update(question.id, {
                          selected: event.currentTarget.checked
                            ? [...response.selected, option.id]
                            : response.selected.filter((id) => id !== option.id),
                        })
                      }
                    />
                  )
                })
              ) : (
                <Radio.Group
                  value={response.selected.length > 0 ? String(response.selected[0]) : null}
                  onChange={(value) => update(question.id, { selected: [Number(value)] })}
                >
                  <Stack gap="xs">
                    {options.map((option) => (
                      <Radio
                        key={option.id}
                        value={String(option.id)}
                        disabled={submitted}
                        color={submitted && correctIds.has(option.id) ? 'teal' : undefined}
                        label={
                          <OptionLabel
                            option={option}
                            state={
                              !submitted
                                ? 'plain'
                                : correctIds.has(option.id)
                                  ? 'correct'
                                  : response.selected.includes(option.id)
                                    ? 'wrong'
                                    : 'plain'
                            }
                          />
                        }
                      />
                    ))}
                  </Stack>
                </Radio.Group>
              )}
            </Stack>
          </Paper>
        )
      })}

      <Group justify="space-between" wrap="wrap" gap="sm">
        <Text fw={600}>
          {t('quiz.score', { score: formatPoints(total), max: maxScore(run.spec) })}
        </Text>
        {submitted ? (
          <Button
            variant="default"
            leftSection={<IconRefresh size={16} />}
            onClick={() =>
              // Answers only — the order stays as it was dealt.
              setState((current) => ({ ...current, responses: {}, submitted: false }))
            }
          >
            {t('quiz.tryAgain')}
          </Button>
        ) : (
          <Button onClick={() => setState((current) => ({ ...current, submitted: true }))}>
            {t('quiz.submit')}
          </Button>
        )}
      </Group>
    </Stack>
  )
}

function OptionLabel({
  option,
  state,
}: {
  option: QuizOption
  state: 'plain' | 'correct' | 'wrong'
}) {
  return (
    <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
      <Text
        fz="sm"
        c={state === 'correct' ? 'teal' : state === 'wrong' ? 'red' : undefined}
        style={{ minWidth: 0 }}
      >
        {option.content.text}
      </Text>
      {state === 'correct' && <IconCheck size={14} color="var(--mantine-color-teal-6)" />}
      {option.content.imageUrl && <Image src={option.content.imageUrl} h={28} w="auto" />}
    </Group>
  )
}
