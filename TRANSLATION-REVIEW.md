# Translation review

The UI ships in three languages. `src/i18n/locales/en.json` is the reference —
`th.json` and `zh.json` must always carry exactly the same key set (there is a
parity check in the verification steps below).

| Locale | File | Confidence |
|---|---|---|
| English | `en.json` | Reference copy |
| ไทย | `th.json` | High |
| 简体中文 | `zh.json` | Good, but product terminology should be confirmed |

## Terms worth a native check

These are the words where a workspace may already have a house style, and where
picking differently changes how the product reads. Nothing here is *wrong* — the
question is whether it matches what your users expect.

| English | ไทย | 简体中文 | Note |
|---|---|---|---|
| Suspend | ระงับ | 停用 | An account action, not a billing one |
| Restore | คืนสิทธิ์ | 恢复 | Undo of Suspend |
| Workspace | พื้นที่ทำงาน | 工作区 | Used throughout; keep consistent |
| Role | บทบาท | 角色 | Matches Keycloak's own wording |
| Accent (colour) | สี | 主题色 | Ubuntu calls this the accent colour |
| Wallpaper / Background | พื้นหลัง | 背景 | The Settings section is "Background" |
| Sample data | ข้อมูลตัวอย่าง | 示例数据 | Marks the placeholder dashboard figures |
| Sign in / Sign out | เข้าสู่ระบบ / ออกจากระบบ | 登录 / 退出登录 | |

## Deliberately not translated

- The product name **litejam**
- Wallpaper titles and artist credits in `src/theme/wallpapers.ts` — proper nouns,
  and the CC BY-SA attribution must stay verbatim
- Dependency names and version strings on the About panel
- `Auth realm` / `Auth client` labels — these name Keycloak concepts and are
  clearer left in English next to their raw values

## Known gap: backend messages are not localised

Errors surfaced from the API (via `errorMessage()` in `src/api/client.ts`) are
shown exactly as the backend sends them. Today those arrive in Thai regardless of
the interface language — e.g. a 403 renders as
`กรุณาเข้าสู่ระบบก่อนใช้งาน` even when the UI is set to English or Chinese.

Fixing this properly needs the backend to honour an `Accept-Language` header, or
to return a stable machine-readable `error` code that the frontend can map to its
own catalogue. The `error` field is already present in the payload, so the second
option would be straightforward once the codes are documented.

## Adding a language

1. Copy `en.json`, translate the values, save as `<code>.json`
2. Register it in `LANGUAGES` and the `resources` map in `src/i18n/index.ts`
3. If dayjs names the locale differently, add it to `DAYJS_LOCALE`
4. Re-run the key parity check

Note that `/auth/locale` on the backend currently accepts only `en`, `th` and
`zh`, so a fourth language would be interface-only until that list grows.
