import { useState } from 'react'
import {
  Anchor,
  FileInput,
  Group,
  Input,
  Loader,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core'
import { IconExternalLink, IconPaperclip } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { resolveFileUrl } from '@/api/client'
import {
  emptyFileSource,
  mimeMatches,
  useFileList,
  type FileSource,
  type FileSourceMode,
} from '@/api/files'

const MODE_LABEL_KEYS: Record<FileSourceMode, string> = {
  keep: 'learn.mediaSourceKeep',
  upload: 'learn.mediaSourceUpload',
  url: 'learn.mediaSourceUrl',
  existing: 'learn.mediaSourceExisting',
}

interface FileSourcePickerProps {
  /** Offered modes; the first one is what the caller should seed `value` with. */
  modes: FileSourceMode[]
  value: FileSource
  onChange: (value: FileSource) => void
  label?: string
  accept?: string
  supportHint?: string
  /** The selected media type's MIME allow-list, used to pre-filter existing files. */
  mimetype?: string[]
  /** Shown in `keep` mode so it is clear what is being kept. */
  currentFileUrl?: string | null
  /**
   * The file name behind a pick, so a form can seed a name field from it. Only
   * fired for `upload` and `existing`, where a pick is a single deliberate
   * action — a URL is typed character by character and has no name until it is
   * fetched.
   */
  onPickName?: (fileName: string) => void
  disabled?: boolean
  error?: string | null
}

/**
 * Where a media item's file comes from: keep the current one, upload, fetch a
 * URL, or reuse something already uploaded.
 *
 * Fully controlled — the parent owns the value because it also caches what the
 * source resolved to, so a retry after a failed save does not upload twice.
 * Nothing here uploads; that happens in `resolveFileSource` at submit time.
 */
export function FileSourcePicker({
  modes,
  value,
  onChange,
  label,
  accept,
  supportHint,
  mimetype,
  currentFileUrl,
  onPickName,
  disabled,
  error,
}: FileSourcePickerProps) {
  const { t } = useTranslation()
  const [showAll, setShowAll] = useState(false)

  const files = useFileList(value.mode === 'existing')
  const patterns = mimetype ?? []
  const rows = files.data ?? []
  const visible =
    showAll || patterns.length === 0 ? rows : rows.filter((row) => mimeMatches(row.mimeType, patterns))

  const modeData = modes.map((mode) => ({ value: mode, label: t(MODE_LABEL_KEYS[mode]) }))
  const selectMode = (mode: string) => onChange(emptyFileSource(mode as FileSourceMode))

  return (
    <Input.Wrapper label={label ?? t('learn.mediaSourceLabel')} error={error ?? undefined}>
      <Stack gap="xs" mt={6}>
        {modes.length > 1 && (
          <>
            {/* Four labels do not fit side by side on a narrow screen. */}
            <SegmentedControl
              fullWidth
              size="xs"
              visibleFrom="sm"
              data={modeData}
              value={value.mode}
              onChange={selectMode}
              disabled={disabled}
            />
            <Select
              hiddenFrom="sm"
              allowDeselect={false}
              data={modeData}
              value={value.mode}
              onChange={(mode) => mode && selectMode(mode)}
              disabled={disabled}
            />
          </>
        )}

        {value.mode === 'keep' &&
          (currentFileUrl ? (
            <Anchor href={resolveFileUrl(currentFileUrl)} target="_blank" rel="noreferrer" fz="sm">
              <Group gap={4} component="span" wrap="nowrap">
                <IconExternalLink size={14} />
                {t('learn.mediaCurrentFile')}
              </Group>
            </Anchor>
          ) : (
            <Text fz="sm" c="dimmed">
              {t('learn.mediaCurrentFile')}
            </Text>
          ))}

        {value.mode === 'upload' && (
          <FileInput
            placeholder={t('learn.mediaFilePlaceholder')}
            accept={accept}
            leftSection={<IconPaperclip size={16} />}
            clearable
            disabled={disabled}
            description={supportHint ? t('learn.mediaSupportHint', { list: supportHint }) : undefined}
            value={value.file}
            onChange={(file) => {
              onChange({ mode: 'upload', file })
              if (file) onPickName?.(file.name)
            }}
          />
        )}

        {value.mode === 'url' && (
          <TextInput
            type="url"
            placeholder={t('learn.mediaUrlPlaceholder')}
            disabled={disabled}
            value={value.url}
            onChange={(event) => onChange({ mode: 'url', url: event.currentTarget.value })}
          />
        )}

        {value.mode === 'existing' && (
          <>
            <Select
              searchable
              limit={50}
              placeholder={t('learn.mediaExistingPlaceholder')}
              nothingFoundMessage={t('learn.mediaExistingEmpty')}
              disabled={disabled}
              rightSection={files.isLoading ? <Loader size={14} /> : undefined}
              data={visible.map((row) => ({
                value: String(row.id),
                label: row.fileName || `#${row.id}`,
              }))}
              value={value.fileUploadId == null ? null : String(value.fileUploadId)}
              onChange={(id) => {
                onChange({ mode: 'existing', fileUploadId: id == null ? null : Number(id) })
                if (id == null) return
                const picked = rows.find((row) => String(row.id) === id)
                if (picked?.fileName) onPickName?.(picked.fileName)
              }}
            />
            {/* Converted (HLS) and Guitar Pro files no longer report a MIME type
                that matches the media type, so the filter has to be escapable. */}
            <Switch
              size="xs"
              label={t('learn.mediaExistingShowAll')}
              checked={showAll}
              onChange={(event) => setShowAll(event.currentTarget.checked)}
            />
          </>
        )}
      </Stack>
    </Input.Wrapper>
  )
}
