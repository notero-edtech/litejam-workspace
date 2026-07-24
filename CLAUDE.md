# Project rules

## Responsive

Every UI change must work down to a **360px-wide viewport**. Responsive behaviour is
part of the task, not a follow-up — a change that only looks right on a desktop
window is not finished.

**Building**

- Use Mantine's responsive props and breakpoints rather than hard-coded pixel
  widths: `cols={{ base: 2, sm: 4 }}`, `hiddenFrom`, `visibleFrom`, the `AppShell`
  `breakpoint`, and the `maw`/`w` props.
- Content that is naturally wide — tables, wallpaper grids, code blocks — scrolls
  inside its own container. **`document.body` must never scroll horizontally.**
- Any flex or grid child that holds long text needs `min-width: 0`, otherwise it
  refuses to shrink and pushes the layout wide. This has bitten this project more
  than once (settings panel, profile rows, user table cells).
- Prefer one navigation path on narrow screens. Don't nest a second sidebar or
  rail inside the app shell — fold it into the existing sidebar tree or a drawer.
- Write breakpoints in CSS Modules via the configured `postcss-preset-mantine`;
  `@media (max-width: 47.99em)` is "below `sm`" and matches Mantine's scale.

**Verifying**

- Resize the browser window and look at it. The narrow layout must be checked,
  not assumed.
- The browser automation's `resize_window` in this environment often reports
  success while `window.innerWidth` stays unchanged. When that happens, fall back
  to asserting the emitted `@media` rules in `document.styleSheets` and checking
  `document.documentElement.scrollWidth <= clientWidth`.
- **State which method was used.** Never report a narrow layout as "checked" when
  the window could not actually be resized — say it was verified from the emitted
  CSS instead.
