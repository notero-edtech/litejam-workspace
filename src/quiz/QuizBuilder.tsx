import { useState } from 'react'
import {
  Accordion,
  ActionIcon,
  Alert,
  Button,
  Center,
  Checkbox,
  FileButton,
  Group,
  Input,
  Loader,
  NumberInput,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Tabs,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconAlertTriangle, IconPlus, IconTrash, IconUpload } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'

import {
  addOption,
  applyType,
  buildSpec,
  emptyQuestion,
  ENGINES,
  loadSpec,
  removeOption,
  setPercen,
  toggleCorrect,
  type QuestionForm,
  type QuizMetaForm,
} from './form'
import { QuizPlayer } from './QuizPlayer'
import {
  isChoiceType,
  parseQuizSpecJson,
  QUIZ_ORDER_BY,
  QUIZ_QUESTION_TYPES,
  type QuizEngine,
  type QuizOrderBy,
  type QuizQuestionType,
  type QuizSpec,
} from './spec'

const TYPE_LABEL_KEYS: Record<QuizQuestionType, string> = {
  singleChoice: 'quiz.typeSingleChoice',
  multipleChoice: 'quiz.typeMultipleChoice',
  trueFalse: 'quiz.typeTrueFalse',
  text: 'quiz.typeText',
}

const ENGINE_LABEL_KEYS: Record<QuizEngine, string> = {
  TRUE_ALL: 'quiz.engineTrueAll',
  SOME: 'quiz.engineSome',
  SOME_CEIL: 'quiz.engineSomeCeil',
  SOME_FLOOR: 'quiz.engineSomeFloor',
  TEXT_EXACT: 'quiz.engineTextExact',
}

const ORDER_LABEL_KEYS: Record<QuizOrderBy, string> = {
  asc: 'quiz.orderAsc',
  desc: 'quiz.orderDesc',
  random: 'quiz.orderRandom',
}

function orderOptions(t: TFunction) {
  return QUIZ_ORDER_BY.map((value) => ({ value, label: t(ORDER_LABEL_KEYS[value]) }))
}

/** Mantine number inputs hand back `''` when cleared. */
function toNumber(value: number | string): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

interface QuizBuilderProps {
  meta: QuizMetaForm
  onMetaChange: (meta: QuizMetaForm) => void
  questions: QuestionForm[]
  onQuestionsChange: (questions: QuestionForm[]) => void
  disabled?: boolean
  /** The existing quiz file is still being read. */
  loading?: boolean
  /** The single first-problem message from `validateQuestions`. */
  error?: string | null
  hint?: string | null
}

/**
 * Author a quiz spec without touching JSON.
 *
 * Fully controlled, like `FileSourcePicker`: the parent owns the questions,
 * because it is also the thing that has to turn them into a file on save.
 * `buildSpec` / `validateQuestions` live in `form.ts` rather than behind an
 * imperative handle, so both this component and the submit path call the same
 * pure functions.
 */
export function QuizBuilder({
  meta,
  onMetaChange,
  questions,
  onQuestionsChange,
  disabled,
  loading,
  error,
  hint,
}: QuizBuilderProps) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<string | null>('build')
  const [previewSpec, setPreviewSpec] = useState<QuizSpec | null>(null)
  const [open, setOpen] = useState<string[]>([])
  // Bumped to remount the file button, so the same file can be picked twice.
  const [importNonce, setImportNonce] = useState(0)
  const [importError, setImportError] = useState<string | null>(null)

  const changeTab = (next: string | null) => {
    // Built once here, never during render: a fresh spec object on every
    // keystroke would re-deal the preview's question order as you type.
    if (next === 'preview') setPreviewSpec(buildSpec(meta, questions))
    setTab(next)
  }

  const addQuestion = () => {
    const question = emptyQuestion()
    onQuestionsChange([...questions, question])
    setOpen((current) => [...current, question.key])
  }

  const updateQuestion = (index: number, next: QuestionForm) =>
    onQuestionsChange(questions.map((question, position) => (position === index ? next : question)))

  const removeQuestion = (index: number) =>
    onQuestionsChange(questions.filter((_, position) => position !== index))

  const importFile = async (file: File | null) => {
    if (!file) return
    setImportNonce((nonce) => nonce + 1)
    setImportError(null)

    const spec = parseQuizSpecJson(await file.text())
    if (!spec) {
      setImportError(t('quiz.importInvalid', { name: file.name }))
      return
    }

    const apply = () => {
      const loaded = loadSpec(spec)
      onMetaChange(loaded.meta)
      onQuestionsChange(loaded.questions)
      setOpen([])
    }

    // Import replaces everything, so ask first when there is something to lose.
    if (questions.length === 0) {
      apply()
      return
    }
    modals.openConfirmModal({
      title: t('quiz.importConfirmTitle'),
      children: <Text size="sm">{t('quiz.importConfirmBody')}</Text>,
      labels: { confirm: t('quiz.importConfirm'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: apply,
    })
  }

  return (
    <Input.Wrapper label={t('quiz.builderLabel')} error={error ?? undefined}>
      <Tabs value={tab} onChange={changeTab} mt={6}>
        <Tabs.List>
          <Tabs.Tab value="build">{t('quiz.tabBuild')}</Tabs.Tab>
          <Tabs.Tab value="preview">{t('quiz.tabPreview')}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="build" pt="sm">
          <Stack gap="sm">
            {hint && (
              <Text fz="xs" c="dimmed">
                {hint}
              </Text>
            )}
            {importError && (
              <Alert color="yellow" icon={<IconAlertTriangle size={16} />}>
                {importError}
              </Alert>
            )}

            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <TextInput
                label={t('quiz.titleLabel')}
                placeholder={t('quiz.titlePlaceholder')}
                disabled={disabled}
                value={meta.title}
                onChange={(event) => onMetaChange({ ...meta, title: event.currentTarget.value })}
              />
              <TextInput
                label={t('quiz.quizIdLabel')}
                placeholder={t('quiz.quizIdPlaceholder')}
                disabled={disabled}
                value={meta.quizId}
                onChange={(event) => onMetaChange({ ...meta, quizId: event.currentTarget.value })}
              />
              <Select
                label={t('quiz.orderByLabel')}
                allowDeselect={false}
                disabled={disabled}
                data={orderOptions(t)}
                value={meta.orderBy}
                onChange={(value) =>
                  value && onMetaChange({ ...meta, orderBy: value as QuizOrderBy })
                }
              />
              <TextInput
                label={t('quiz.seedLabel')}
                placeholder={t('quiz.seedPlaceholder')}
                description={t('quiz.seedHint')}
                disabled={disabled || meta.orderBy !== 'random'}
                value={meta.seed}
                onChange={(event) => onMetaChange({ ...meta, seed: event.currentTarget.value })}
              />
            </SimpleGrid>

            {loading ? (
              <Center py="lg">
                <Loader size="sm" />
              </Center>
            ) : questions.length === 0 ? (
              <Text fz="sm" c="dimmed">
                {t('quiz.noQuestions')}
              </Text>
            ) : (
              <Accordion variant="separated" multiple value={open} onChange={setOpen}>
                {questions.map((question, index) => (
                  <Accordion.Item key={question.key} value={question.key}>
                    <Accordion.Control>
                      <div style={{ minWidth: 0 }}>
                        <Text fz="sm" fw={500}>
                          {t('quiz.questionHeading', { n: index + 1 })}
                        </Text>
                        <Text fz="xs" c="dimmed" truncate>
                          {question.promptText}
                        </Text>
                      </div>
                    </Accordion.Control>
                    <Accordion.Panel>
                      <QuestionCard
                        question={question}
                        index={index}
                        disabled={disabled}
                        onChange={(next) => updateQuestion(index, next)}
                        onRemove={() => removeQuestion(index)}
                      />
                    </Accordion.Panel>
                  </Accordion.Item>
                ))}
              </Accordion>
            )}

            <Group gap="sm" wrap="wrap">
              <Button
                variant="light"
                size="compact-sm"
                leftSection={<IconPlus size={16} />}
                disabled={disabled}
                onClick={addQuestion}
              >
                {t('quiz.addQuestion')}
              </Button>
              <FileButton key={importNonce} accept="application/json,.json" onChange={importFile}>
                {(props) => (
                  <Button
                    {...props}
                    variant="default"
                    size="compact-sm"
                    leftSection={<IconUpload size={16} />}
                    disabled={disabled}
                  >
                    {t('quiz.import')}
                  </Button>
                )}
              </FileButton>
            </Group>
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="preview" pt="sm">
          <QuizPlayer spec={previewSpec} />
        </Tabs.Panel>
      </Tabs>
    </Input.Wrapper>
  )
}

interface QuestionCardProps {
  question: QuestionForm
  index: number
  disabled?: boolean
  onChange: (question: QuestionForm) => void
  onRemove: () => void
}

function QuestionCard({ question, index, disabled, onChange, onRemove }: QuestionCardProps) {
  const { t } = useTranslation()
  const engines = ENGINES[question.type]
  const choice = isChoiceType(question.type)
  const locked = question.type === 'trueFalse'

  const weightSum = question.correctIds.reduce(
    (sum, position) => sum + (question.percens[position] ?? 0),
    0,
  )

  return (
    <Stack gap="sm">
      <Select
        label={t('quiz.typeLabel')}
        allowDeselect={false}
        disabled={disabled}
        data={QUIZ_QUESTION_TYPES.map((value) => ({ value, label: t(TYPE_LABEL_KEYS[value]) }))}
        value={question.type}
        onChange={(value) => value && onChange(applyType(question, value as QuizQuestionType))}
      />

      <Textarea
        label={t('quiz.promptLabel')}
        placeholder={t('quiz.promptPlaceholder')}
        autosize
        minRows={2}
        maxRows={4}
        disabled={disabled}
        value={question.promptText}
        onChange={(event) => onChange({ ...question, promptText: event.currentTarget.value })}
      />

      <Switch
        size="xs"
        label={t('quiz.promptMediaToggle')}
        disabled={disabled}
        checked={question.showPromptMedia}
        onChange={(event) =>
          onChange({ ...question, showPromptMedia: event.currentTarget.checked })
        }
      />
      {question.showPromptMedia && (
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
          <TextInput
            label={t('quiz.imageUrlLabel')}
            disabled={disabled}
            value={question.promptImageUrl}
            onChange={(event) =>
              onChange({ ...question, promptImageUrl: event.currentTarget.value })
            }
          />
          <TextInput
            label={t('quiz.videoUrlLabel')}
            disabled={disabled}
            value={question.promptVideoUrl}
            onChange={(event) =>
              onChange({ ...question, promptVideoUrl: event.currentTarget.value })
            }
          />
          <TextInput
            label={t('quiz.audioUrlLabel')}
            disabled={disabled}
            value={question.promptAudioUrl}
            onChange={(event) =>
              onChange({ ...question, promptAudioUrl: event.currentTarget.value })
            }
          />
        </SimpleGrid>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2, md: choice ? 4 : 2 }} spacing="sm">
        <NumberInput
          label={t('quiz.pointsLabel')}
          min={1}
          step={1}
          allowDecimal={false}
          disabled={disabled}
          value={question.pointsValue}
          onChange={(value) => onChange({ ...question, pointsValue: toNumber(value) })}
        />
        <Select
          label={t('quiz.engineLabel')}
          allowDeselect={false}
          disabled={disabled || engines.length === 1}
          data={engines.map((value) => ({ value, label: t(ENGINE_LABEL_KEYS[value]) }))}
          value={question.engine}
          onChange={(value) => value && onChange({ ...question, engine: value as QuizEngine })}
        />
        {choice && (
          <Select
            label={t('quiz.optionOrderLabel')}
            allowDeselect={false}
            disabled={disabled}
            data={orderOptions(t)}
            value={question.orderBy}
            onChange={(value) => value && onChange({ ...question, orderBy: value as QuizOrderBy })}
          />
        )}
        {choice && question.orderBy === 'random' && (
          <TextInput
            label={t('quiz.seedLabel')}
            placeholder={t('quiz.seedPlaceholder')}
            disabled={disabled}
            value={question.seed}
            onChange={(event) => onChange({ ...question, seed: event.currentTarget.value })}
          />
        )}
      </SimpleGrid>

      {choice ? (
        <Stack gap="xs">
          <Text fz="sm" fw={500}>
            {t('quiz.optionsLabel')}
          </Text>
          {locked && (
            <Text fz="xs" c="dimmed">
              {t('quiz.trueFalseHint')}
            </Text>
          )}

          {question.options.map((option, position) => {
            const marked = question.correctIds.includes(position)
            return (
              <Stack key={option.key} gap={4}>
                <Group gap="xs" wrap="nowrap">
                  {question.type === 'multipleChoice' ? (
                    <Checkbox
                      aria-label={t('quiz.markCorrect')}
                      disabled={disabled}
                      checked={marked}
                      onChange={() => onChange(toggleCorrect(question, position))}
                    />
                  ) : (
                    <Radio
                      aria-label={t('quiz.markCorrect')}
                      disabled={disabled}
                      checked={marked}
                      onChange={() => onChange(toggleCorrect(question, position))}
                    />
                  )}
                  <TextInput
                    style={{ flex: 1, minWidth: 0 }}
                    placeholder={t('quiz.optionPlaceholder', { n: position + 1 })}
                    disabled={disabled || locked}
                    value={option.text}
                    onChange={(event) =>
                      onChange({
                        ...question,
                        options: question.options.map((current, other) =>
                          other === position
                            ? { ...current, text: event.currentTarget.value }
                            : current,
                        ),
                      })
                    }
                  />
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    aria-label={t('quiz.removeOption', { n: position + 1 })}
                    disabled={disabled || locked || question.options.length <= 2}
                    onClick={() => onChange(removeOption(question, position))}
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Group>
                {/* Its own line: the row is already full at 360px. */}
                {question.type === 'multipleChoice' && marked && (
                  <NumberInput
                    size="xs"
                    ml={34}
                    label={t('quiz.weightLabel')}
                    min={0}
                    max={1}
                    step={0.001}
                    decimalScale={3}
                    disabled={disabled}
                    value={question.percens[position] ?? 0}
                    onChange={(value) => onChange(setPercen(question, position, toNumber(value)))}
                  />
                )}
              </Stack>
            )
          })}

          {question.type === 'multipleChoice' && question.correctIds.length > 0 && (
            <Text fz="xs" c="dimmed">
              {t('quiz.weightHint')} · {t('quiz.weightSum', { sum: Math.round(weightSum * 1000) / 1000 })}
            </Text>
          )}

          {!locked && (
            <Group>
              <Button
                variant="subtle"
                size="compact-xs"
                leftSection={<IconPlus size={14} />}
                disabled={disabled}
                onClick={() => onChange(addOption(question))}
              >
                {t('quiz.addOption')}
              </Button>
            </Group>
          )}
        </Stack>
      ) : (
        <Stack gap="xs">
          <TextInput
            label={t('quiz.correctTextLabel')}
            placeholder={t('quiz.correctTextPlaceholder')}
            disabled={disabled}
            value={question.correctText}
            onChange={(event) => onChange({ ...question, correctText: event.currentTarget.value })}
          />
          <Checkbox
            size="xs"
            label={t('quiz.caseSensitiveLabel')}
            disabled={disabled}
            checked={question.caseSensitive}
            onChange={(event) =>
              onChange({ ...question, caseSensitive: event.currentTarget.checked })
            }
          />
        </Stack>
      )}

      <Group justify="flex-end">
        <Button
          variant="subtle"
          color="red"
          size="compact-sm"
          leftSection={<IconTrash size={14} />}
          disabled={disabled}
          onClick={onRemove}
        >
          {t('quiz.removeQuestion', { n: index + 1 })}
        </Button>
      </Group>
    </Stack>
  )
}
