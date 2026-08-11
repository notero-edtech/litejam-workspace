import { resolveFileUrl } from '@/api/client'
import { PAIR_MEDIA_TYPE, isQuizMediaType, type MediaItem } from '@/api/learn'
import { QuizPlayer } from '@/quiz/QuizPlayer'

import { AlphaTabViewer } from './AlphaTabViewer'
import { HlsMedia } from './HlsMedia'
import { MediaFilePreview } from './MediaFilePreview'

interface MediaViewerProps {
  media: MediaItem
}

/**
 * Render one MediaItem with the right viewer for its type — the single mapping
 * shared by the per-row preview and the lesson player (spec §8.2).
 *
 * The order matters: a BACKING_TRACK comes as a pair (an mp3 and a JSON chord
 * file), told apart only by tags, so the `json` half must fall through to the
 * file preview rather than be handed to `<audio>`. Everything without a
 * dedicated player — SONG_AI, that JSON half, a missing file — ends at
 * `MediaFilePreview`, which copes with "no file" on its own.
 */
export function MediaViewer({ media }: MediaViewerProps) {
  const { mediaType, fileUrl, tags } = media

  if (fileUrl && mediaType === 'VIDEO') {
    return <HlsMedia kind="video" src={resolveFileUrl(fileUrl)} />
  }

  if (fileUrl && mediaType === 'TAB') {
    return <AlphaTabViewer fileUrl={fileUrl} />
  }

  if (fileUrl && mediaType === PAIR_MEDIA_TYPE && !(tags ?? []).includes('json')) {
    return <HlsMedia kind="audio" src={resolveFileUrl(fileUrl)} />
  }

  if (isQuizMediaType(mediaType)) {
    return <QuizPlayer fileUrl={fileUrl} />
  }

  return <MediaFilePreview fileUrl={fileUrl} name={media.name} mediaType={mediaType} />
}
