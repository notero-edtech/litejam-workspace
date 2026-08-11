import { Center, Loader } from '@mantine/core'

/**
 * Shown while a lazy route's chunk resolves on the very first render.
 *
 * Every route in this app is code-split, so without one react-router has
 * nothing to put on screen for that moment and says so in the console.
 */
export function RouteFallback() {
  return (
    <Center mih="100vh">
      <Loader />
    </Center>
  )
}
