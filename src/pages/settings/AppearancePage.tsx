import {
  Button,
  CheckIcon,
  ColorSwatch,
  FileButton,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
  useMantineColorScheme,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconPhotoOff, IconPlus } from '@tabler/icons-react'

import { useAppearance } from '@/appearance/useAppearance'
import { ACCENTS } from '@/theme/palettes'
import { CUSTOM_WALLPAPER, WALLPAPERS, wallpaperThumbUrl } from '@/theme/wallpapers'

import classes from './AppearancePage.module.css'
import { useTranslation } from 'react-i18next'

/** localStorage tops out around 5 MB, and the data URL inflates by ~33%. */
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024

const STYLES = [
  { value: 'light', labelKey: 'settings.appearance.light' },
  { value: 'dark', labelKey: 'settings.appearance.dark' },
  { value: 'auto', labelKey: 'settings.appearance.auto' },
] as const

export function AppearancePage() {
  const { t } = useTranslation()
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const {
    accent,
    setAccent,
    wallpaper,
    setWallpaper,
    setCustomWallpaper,
    wallpaperUrl,
    customWallpaper,
  } = useAppearance()

  const previewStyle = wallpaperUrl ? { backgroundImage: `url("${wallpaperUrl}")` } : undefined

  const handleUpload = (file: File | null) => {
    if (!file) return

    if (!file.type.startsWith('image/')) {
      notifications.show({
        title: t('settings.appearance.notAnImage'),
        message: t('settings.appearance.notAnImageBody'),
        color: 'red',
      })
      return
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      notifications.show({
        title: t('settings.appearance.tooLarge'),
        message: t('settings.appearance.tooLargeBody', {
          size: (file.size / 1024 / 1024).toFixed(1),
        }),
        color: 'red',
      })
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setCustomWallpaper(String(reader.result))
      setWallpaper(CUSTOM_WALLPAPER)
      notifications.show({
        title: t('settings.appearance.updated'),
        message: file.name,
        color: 'teal',
      })
    }
    reader.onerror = () =>
      notifications.show({
        title: t('settings.appearance.readFailed'),
        message: file.name,
        color: 'red',
      })
    reader.readAsDataURL(file)
  }

  return (
    <Stack gap="xl" maw={780}>
      <div>
        <Title order={2}>{t('settings.appearance.title')}</Title>
        <Text c="dimmed" fz="sm">
          {t('settings.appearance.subtitle')}
        </Text>
      </div>

      {/* ---------- Style ---------- */}
      <div>
        <Text fw={600} mb="xs">
          {t('settings.appearance.style')}
        </Text>
        <Paper p="md">
          <Group align="flex-start" gap="md" wrap="nowrap">
            {STYLES.map((style) => (
              <UnstyledButton
                key={style.value}
                className={classes.styleCard}
                data-active={colorScheme === style.value || undefined}
                onClick={() => setColorScheme(style.value)}
                aria-pressed={colorScheme === style.value}
              >
                <div className={classes.preview} style={previewStyle}>
                  {/* The rear window is dark in every GNOME variant; only the
                      front one reflects the scheme. */}
                  <div
                    className={`${classes.mockWindow} ${classes.mockBack} ${classes.darkWindow}`}
                  />
                  <div
                    className={`${classes.mockWindow} ${classes.mockFront} ${
                      style.value === 'light'
                        ? classes.lightWindow
                        : style.value === 'dark'
                          ? classes.darkWindow
                          : classes.splitWindow
                    }`}
                  />
                </div>
                <Text fz="sm" ta="center" mt={6}>
                  {t(style.labelKey)}
                </Text>
              </UnstyledButton>
            ))}
          </Group>
        </Paper>
      </div>

      {/* ---------- Color ---------- */}
      <div>
        <Text fw={600} mb="xs">
          {t('settings.appearance.color')}
        </Text>
        <Paper p="md">
          <Group gap="sm" wrap="wrap">
            {ACCENTS.map((item) => (
              <Tooltip key={item.key} label={t(item.labelKey)} withArrow>
                <ColorSwatch
                  component="button"
                  type="button"
                  color={item.hex}
                  size={30}
                  onClick={() => setAccent(item.key)}
                  aria-label={t(item.labelKey)}
                  aria-pressed={accent === item.key}
                  style={{
                    cursor: 'pointer',
                    outline:
                      accent === item.key
                        ? `2px solid ${item.hex}`
                        : '2px solid transparent',
                    outlineOffset: 3,
                  }}
                >
                  {accent === item.key && <CheckIcon size={12} style={{ color: '#fff' }} />}
                </ColorSwatch>
              </Tooltip>
            ))}
          </Group>
        </Paper>
      </div>

      {/* ---------- Background ---------- */}
      <div>
        <Group justify="space-between" align="center" mb="xs">
          <Text fw={600}>{t('settings.appearance.background')}</Text>
          <FileButton onChange={handleUpload} accept="image/png,image/jpeg,image/webp">
            {(props) => (
              <Button {...props} variant="subtle" size="compact-sm" leftSection={<IconPlus size={16} />}>
                {t('settings.appearance.addPicture')}
              </Button>
            )}
          </FileButton>
        </Group>

        <Paper p="md">
          <SimpleGrid cols={{ base: 2, xs: 3, sm: 4 }} spacing="sm">
            <UnstyledButton
              className={classes.tile}
              data-active={wallpaper === '' || undefined}
              onClick={() => setWallpaper('')}
              aria-label={t('settings.appearance.noBackground')}
              aria-pressed={wallpaper === ''}
            >
              <Group h="100%" justify="center" align="center" gap={6}>
                <IconPhotoOff size={18} />
                <Text fz="xs">{t('common.none')}</Text>
              </Group>
              {wallpaper === '' && (
                <span className={classes.tileCheck}>
                  <IconCheck size={12} />
                </span>
              )}
            </UnstyledButton>

            {customWallpaper && (
              <UnstyledButton
                className={classes.tile}
                data-active={wallpaper === CUSTOM_WALLPAPER || undefined}
                style={{ backgroundImage: `url("${customWallpaper}")` }}
                onClick={() => setWallpaper(CUSTOM_WALLPAPER)}
                aria-label={t('settings.appearance.yourPicture')}
                aria-pressed={wallpaper === CUSTOM_WALLPAPER}
              >
                {wallpaper === CUSTOM_WALLPAPER && (
                  <span className={classes.tileCheck}>
                    <IconCheck size={12} />
                  </span>
                )}
              </UnstyledButton>
            )}

            {WALLPAPERS.map((item) => (
              <Tooltip key={item.slug} label={`${item.label} — ${item.credit}`} withArrow>
                <UnstyledButton
                  className={classes.tile}
                  data-active={wallpaper === item.slug || undefined}
                  style={{ backgroundImage: `url("${wallpaperThumbUrl(item.slug)}")` }}
                  onClick={() => setWallpaper(item.slug)}
                  aria-label={item.label}
                  aria-pressed={wallpaper === item.slug}
                >
                  {wallpaper === item.slug && (
                    <span className={classes.tileCheck}>
                      <IconCheck size={12} />
                    </span>
                  )}
                </UnstyledButton>
              </Tooltip>
            ))}
          </SimpleGrid>
        </Paper>
      </div>
    </Stack>
  )
}
