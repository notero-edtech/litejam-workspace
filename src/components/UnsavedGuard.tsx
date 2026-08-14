import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Group, Modal, Text } from '@mantine/core'
import { modals, useModals } from '@mantine/modals'
import { useTranslation } from 'react-i18next'

/**
 * Stops a half-filled form modal from being thrown away by a stray click.
 *
 * Everything here is shaped by two facts about `@mantine/modals`, both read off
 * its source rather than assumed:
 *
 * 1. **A close cannot be vetoed.** `ModalsProvider` sets `onClose` *after*
 *    spreading the settings we pass, so ours never wins, and `closeModal`
 *    dispatches CLOSE unconditionally. By the time we hear about an outside
 *    click the modal is already gone — asking "are you sure?" then would be
 *    asking after the fact. So the answer is to take the exit away while there
 *    is something to lose, not to ask about it afterwards.
 * 2. **A stacked modal unmounts the one below it.** The provider renders only
 *    `state.current`, so `modals.openConfirmModal` on top of a form would
 *    destroy that form's state — the confirmation would eat the very data it
 *    exists to protect. That is why the prompt below is a plain nested
 *    `<Modal>` owned by the form component: the form stays mounted behind it
 *    and "keep editing" returns to it untouched.
 *
 * While the form is pristine nothing changes — an outside click on an empty
 * form costs nothing, and blocking it would just be in the way.
 */
export function useUnsavedGuard({
  /**
   * Set false when the form is rendered inside a nested `<Modal>` rather than
   * being the body of a `modals.open` one. The id this hook would find is then
   * the *parent's*, and guarding it would take away the close button of a modal
   * this form does not own — see `LearnAttributesModal`, which renders both
   * ways.
   */
  manageModal = true,
}: { manageModal?: boolean } = {}) {
  const { t } = useTranslation()
  const { modals: openModals, updateModal } = useModals()

  // Captured once on mount: the modal this form was rendered into is the one
  // on top of the stack at that moment. Read from the ref afterwards so the
  // effect below does not re-run as other modals come and go.
  const idRef = useRef<string | null>(null)
  const dirtyRef = useRef(false)
  const [dirty, setDirty] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    if (manageModal) idRef.current = openModals[openModals.length - 1]?.id ?? null
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only, by design
  }, [])

  useEffect(() => {
    const modalId = idRef.current
    if (!modalId) return

    // The close button goes too. It is the one exit we cannot intercept, and
    // leaving it would be a single click that discards the work while every
    // other route to the same place asks first.
    updateModal({
      modalId,
      closeOnClickOutside: !dirty,
      closeOnEscape: !dirty,
      withCloseButton: !dirty,
    })
  }, [dirty, updateModal])

  /**
   * Wire to `useForm`'s `onValuesChange`. Every one of these forms runs in
   * uncontrolled mode, where typing does not re-render — so watching
   * `form.isDirty()` from an effect would never fire. The ref check keeps this
   * to a single state update on the first keystroke rather than one per key,
   * which is the whole point of uncontrolled mode.
   */
  const markDirty = useCallback(() => {
    if (dirtyRef.current) return
    dirtyRef.current = true
    setDirty(true)
  }, [])

  /** After a successful save or an explicit reset — there is nothing to lose again. */
  const markClean = useCallback(() => {
    if (!dirtyRef.current) return
    dirtyRef.current = false
    setDirty(false)
  }, [])

  const requestClose = useCallback(() => {
    if (dirtyRef.current) setConfirming(true)
    else modals.closeAll()
  }, [])

  const confirm: ReactNode = (
    <Modal
      opened={confirming}
      onClose={() => setConfirming(false)}
      title={t('common.discardTitle')}
      size="sm"
      centered
      // Sits above the form modal it is rendered inside of.
      zIndex={400}
    >
      <Text fz="sm">{t('common.discardBody')}</Text>
      <Group justify="flex-end" gap="sm" mt="lg">
        <Button variant="default" onClick={() => setConfirming(false)}>
          {t('common.keepEditing')}
        </Button>
        <Button color="red" onClick={() => modals.closeAll()}>
          {t('common.discard')}
        </Button>
      </Group>
    </Modal>
  )

  return { markDirty, markClean, requestClose, confirm }
}
