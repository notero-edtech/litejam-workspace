import { useQuery } from '@tanstack/react-query'

import { resolveFileUrl } from '@/api/client'
import { parseQuizSpecJson, type QuizSpec } from './spec'

/**
 * Read a quiz JSON file from its signed URL.
 *
 * Plain `fetch` rather than the API client on purpose: the URL already carries
 * its own signature, so attaching a Bearer token would leak it to a storage
 * host for no benefit. `resolveFileUrl` puts the API base in front, so while the
 * backend keeps returning host-less paths this stays same-origin too.
 */
export function useQuizSpecFile(fileUrl: string | null | undefined) {
  return useQuery({
    queryKey: ['quiz', 'spec', fileUrl],
    enabled: Boolean(fileUrl),
    retry: false,
    staleTime: Infinity,
    queryFn: async (): Promise<QuizSpec> => {
      if (!fileUrl) throw new Error('No quiz file')
      const response = await fetch(resolveFileUrl(fileUrl))
      if (!response.ok) throw new Error(`Quiz file request failed with ${response.status}`)
      const spec = parseQuizSpecJson(await response.text())
      if (!spec) throw new Error('Not a valid quiz file')
      return spec
    },
  })
}
