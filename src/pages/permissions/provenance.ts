import type { AuthzGrant, GrantEffect } from '@/api/authz-admin'
import { verifiedCoverage, type PermissionEntry } from '@/auth/authz/glob'
import type { EffectValue } from './EffectControl'

/**
 * Working out where a permission's access actually comes from.
 *
 * The toggle on a row only ever reflects that scope's own concrete
 * `permissionKey` grant. Everything else that bears on the row — a glob in the
 * same scope, anything the everyone role says — is reported as a note beneath
 * it rather than folded into the control, because those are edited elsewhere
 * and a toggle that silently stood for four different grants could not be
 * changed truthfully.
 */

export type ProvenanceNote =
  | { kind: 'everyoneKey'; effect: GrantEffect }
  | { kind: 'ownPattern'; effect: GrantEffect; pattern: string }
  | { kind: 'everyonePattern'; effect: GrantEffect; pattern: string }

export interface CoverageIndex {
  notes: ReadonlyMap<string, ProvenanceNote[]>
  /** Explicit `permissionKey` grants of the scope being edited. */
  own: ReadonlyMap<string, GrantEffect>
}

function addNote(target: Map<string, ProvenanceNote[]>, key: string, note: ProvenanceNote) {
  const existing = target.get(key)
  if (existing) existing.push(note)
  else target.set(key, [note])
}

/**
 * Precomputed once per page rather than per row: with 109 permissions and a
 * pattern like `* /**` matching all of them, doing this inside the row would be
 * a hundred passes over the catalogue on every render.
 *
 * Glob-derived notes go through `verifiedCoverage`, so if our reading of the
 * pattern syntax ever stops matching the server's own `covers` count the notes
 * disappear rather than turning into confident fiction.
 */
export function buildCoverageIndex(input: {
  ownGrants: readonly AuthzGrant[]
  /** Grants of the `*` role. Empty when `*` is itself the scope being edited. */
  everyoneGrants: readonly AuthzGrant[]
  catalogue: PermissionEntry[]
}): CoverageIndex {
  const { ownGrants, everyoneGrants, catalogue } = input

  const own = new Map<string, GrantEffect>()
  const notes = new Map<string, ProvenanceNote[]>()

  for (const grant of ownGrants) {
    if (grant.permissionKey) {
      own.set(grant.permissionKey, grant.effect)
      continue
    }
    if (!grant.pattern) continue
    for (const key of verifiedCoverage(grant, catalogue) ?? []) {
      addNote(notes, key, { kind: 'ownPattern', effect: grant.effect, pattern: grant.pattern })
    }
  }

  for (const grant of everyoneGrants) {
    if (grant.permissionKey) {
      addNote(notes, grant.permissionKey, { kind: 'everyoneKey', effect: grant.effect })
      continue
    }
    if (!grant.pattern) continue
    for (const key of verifiedCoverage(grant, catalogue) ?? []) {
      addNote(notes, key, { kind: 'everyonePattern', effect: grant.effect, pattern: grant.pattern })
    }
  }

  return { notes, own }
}

export function effectFor(index: CoverageIndex, key: string): EffectValue {
  return index.own.get(key) ?? null
}

export function notesFor(index: CoverageIndex, key: string): readonly ProvenanceNote[] {
  return index.notes.get(key) ?? []
}

/**
 * Whether a DENY is in play alongside an ALLOW for this key.
 *
 * Worth calling out on its own because it is the rule that surprises people:
 * the server resolves a DENY anywhere as beating every ALLOW, so a row can show
 * "allow" here and still be refused.
 */
export function isOverriddenByDeny(index: CoverageIndex, key: string): boolean {
  const effects = [effectFor(index, key), ...notesFor(index, key).map((note) => note.effect)]
  return effects.includes('DENY') && effects.includes('ALLOW')
}

/** Only the scope's own grants that name a glob — the ones the pattern editor owns. */
export function patternGrantsOf(grants: readonly AuthzGrant[]): AuthzGrant[] {
  return grants.filter((grant) => !grant.permissionKey && grant.pattern)
}
