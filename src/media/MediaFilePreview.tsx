import { Alert, Badge, Button, Center, Code, Group, Loader, Stack, Text } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { IconAlertTriangle, IconExternalLink } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { resolveFileUrl } from '@/api/client'
import { mediaTypeLabel } from '@/api/learn'

interface MediaFilePreviewProps {
  fileUrl?: string | null
  name?: string
  mediaType?: string
}

/** What the fetched file turned out to be. */
type Loaded = { kind: 'json'; text: string } | { kind: 'other' }

/**
 * Fallback viewer for media types with no dedicated player.
 *
 * A JSON file (the `json` half of a BACKING_TRACK pair, a SONG_AI descriptor)
 * is pretty-printed so an operator can read it; anything else is offered as a
 * download link. This is the back office's catch-all — the operator's question
 * is only ever "did the right file land here?", which a link or a JSON dump
 * answers without a bespoke renderer per format.
 */
export function MediaFilePreview({ fileUrl, name, mediaType }: MediaFilePreviewProps) {
  const { t } = useTranslation()
  const resolved = fileUrl ? resolveFileUrl(fileUrl) : null

  // Plain `fetch`, like the quiz loader: the signed URL carries its own
  // credentials, so a Bearer token would leak to the storage host for nothing.
  const file = useQuery({
    queryKey: ['media', 'preview', fileUrl],
    enabled: Boolean(resolved),
    retry: false,
    staleTime: Infinity,
    queryFn: async (): Promise<Loaded> => {
      const response = await fetch(resolved!)
      if (!response.ok) throw new Error(`File request failed with ${response.status}`)
      const contentType = response.headers.get('content-type') ?? ''
      if (contentType.includes('application/json')) {
        // Re-serialise rather than echo the bytes so the indentation is
        // consistent regardless of how the file was written.
        const text = await response.text()
        try {
          return { kind: 'json', text: JSON.stringify(JSON.parse(text), null, 4) }
        } catch {
          return { kind: 'json', text }
        }
      }
      return { kind: 'other' }
    },
  })

  const openButton = resolved && (
    <Button
      variant="light"
      size="compact-sm"
      component="a"
      href={resolved}
      target="_blank"
      rel="noopener noreferrer"
      leftSection={<IconExternalLink size={16} />}
    >
      {t('learn.openFile')}
    </Button>
  )

  const header = (
    <Group gap="sm" wrap="wrap">
      {name && (
        <Text fw={500} style={{ minWidth: 0 }}>
          {name}
        </Text>
      )}
      {mediaType && (
        <Badge variant="light" color="gray" style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}>
          {mediaTypeLabel(mediaType, t)}
        </Badge>
      )}
    </Group>
  )

  if (!resolved) {
    return (
      <Text c="dimmed" fz="sm">
        {t('learn.mediaNoFile')}
      </Text>
    )
  }

  if (file.isLoading) {
    return (
      <Center py="xl">
        <Loader size="sm" />
      </Center>
    )
  }

  // A failed fetch is not fatal here: the file may simply not be previewable in
  // the browser (a Guitar Pro binary served without CORS, say), so still offer
  // the download rather than dead-ending.
  if (file.isError || !file.data) {
    return (
      <Stack gap="sm">
        <Alert color="yellow" icon={<IconAlertTriangle size={18} />}>
          {t('learn.mediaPreviewUnavailable')}
        </Alert>
        {header}
        {openButton}
      </Stack>
    )
  }

  if (file.data.kind === 'json') {
    return (
      <Stack gap="sm">
        {header}
        <Code block mah={384} style={{ overflow: 'auto' }}>
          {file.data.text}
        </Code>
        {openButton}
      </Stack>
    )
  }

  return (
    <Stack gap="sm">
      {header}
      {openButton}
    </Stack>
  )
}
