# Fresh Design System

## Design intent

Fresh should feel clear, lively, unmistakably cute, and calm enough for repeated writing. Every page shares a soft, tactile notebook language: rounded paper surfaces, small physical button edges, the clay notebook mark, cheerful useful copy, and clean typography. Cuteness must support a recognizable product rather than become visual noise.

The current design direction is:

- Fresh blue as the primary action and brand color.
- Cool, clean surfaces with subtle blue-tinted depth.
- Larger, soft corners used consistently at meaningful container levels.
- Restrained Liquid Glass for selection, import, attachment, and elevated focus states.
- Dense but breathable notebook composition with obvious writing and scanning hierarchy.
- Small physical motion that confirms interaction; stronger ambient motion is reserved for login.

## Landing page

The public `/` route is a playful notebook desk. The H1 is `Fresh`, with the concrete subtitle “Notes, lists & little plans.” A paper note, small attachment, mini Kanban board, and framed clay notebook mark form a purposeful, gently rotated collage. These are illustrative previews, marked `aria-hidden`; the real interactive editor lives in the clearly labeled practice notebook below.

Keep the hero unframed at page level. Use an asymmetric desktop layout and stack the copy above the desk on phones, preserving readable controls and a complete scene even when that requires scrolling. Later sections use unframed feature descriptions, a real editor playground, and a privacy/backup keepsake. Do not add generic SaaS bento grids, testimonials, pricing cards, decorative gradient orbs, stock imagery, excessive badges, or vague AI-style promises. Mint and peach are small supporting material accents with dark-theme equivalents; blue remains the identity.

The landing workflow demo must reuse the production `NoteComposer` and `NoteCard` components with the shared Markdown pipeline. It may provide local-only adapters for preview, save, tasks, favorites, attachments, and item actions, but must never approximate the editor or rendered note with separate mock markup or persist demo content to an account.

## Source of truth

Global design tokens and current component styles live in `src/styles/global.css`. `preferences.css` applies explicit appearance choices and semantic accents, and `settings.css` owns the settings dialog. `mobile.css`, imported last, owns phone geometry overrides while reusing the same semantic colors. Reuse semantic variables rather than adding hardcoded light-only colors. Keep explicit light/dark tokens synchronized with the automatic theme.

Core geometry tokens:

| Token              | Value | Use                                           |
| ------------------ | ----- | --------------------------------------------- |
| `--radius-shell`   | 24px  | Sidebar and large shell geometry              |
| `--radius-dialog`  | 22px  | Dialogs                                       |
| `--radius-panel`   | 18px  | Composer, note cards, larger grouped controls |
| `--radius-control` | 12px  | Buttons, fields, navigation rows              |
| `--radius-icon`    | 10px  | Compact icon controls                         |
| `--radius-small`   | 8px   | Menus and small inner controls                |

Do not default everything to maximum rounding. The radius should communicate hierarchy: shell, panel, control, then small control.

## Color and themes

Light theme anchors:

- Background: `#edf5f8`.
- Primary brand: `#5288e8`; action fill: `#346bc7`; hover and emphasis: `#2e61b8`. Use the darker action token for small light-on-blue button labels.
- Main text: `#263246`; body text: `#40566c`.
- Sidebar: `#f8fbfc`; core surface: `#fbfdff`.

Dark theme anchors:

- Background: `#0e1724` to `#111d2b`.
- Primary: `#6e9ff5`; hover: `#8ab2f8`.
- Main text: `#e8f1fb`; body text: `#bac9d9`.
- Sidebar: translucent `#121e2c`; editor: `#132131`.

Theme follows `prefers-color-scheme` by default; account settings can explicitly select light or dark. Five semantic action accents are available: Fresh blue, green, violet, rose, and orange. The notebook artwork keeps its blue identity. Account preferences apply before first paint and update immediately, reverting on failed saves. Any new UI must work in both modes in the same change. Use tokens for backgrounds, text, borders, glass, code, Markdown, status, scrims, scrollbars, and shadows. Do not solve dark mode with a broad inversion filter.

Secondary colors are semantic, not decorative: green for success, coral/red for danger, yellow for favorites, and varied note/tag colors for identity. Avoid making large areas a single blue monochrome field.

## Typography

- Interface stack: `Avenir Next`, Avenir, `Segoe UI`, sans-serif.
- Editor and code stack: `SFMono-Regular`, Consolas, monospace.
- Keep interface headings compact. The notebook does not use hero-scale type.
- Desktop typography remains compact: a 24px notebook heading, 16px section heading, 15px note titles, 14px Markdown with 1.72 line height, and 11px dates. Phones use a 28px notebook heading (26px at 360px and below), 18px section heading, 17px note titles, 15px Markdown with 1.8 line height, and 12px dates. Sidebar navigation grows from 13px/34px desktop rows to 15px/50px mobile rows; mobile icon controls retain 44px targets regardless of pointer detection.
- Editable text fields use at least 16px on phones to avoid automatic focus zoom. Secondary text must remain readable; light-theme muted and faint tokens are `#5d6e82` and `#687b8e`.
- Font weight creates hierarchy; letter spacing remains zero.
- Long names and titles must truncate or wrap intentionally without widening their containers.

## Layout

Desktop uses a 244px shell column and a flexible workspace. The sidebar is inset by 10px, fills the viewport height minus its margins, and uses a 20px corner radius with a quiet border and reduced shadow. Workspace content is capped at 1440px with 24px desktop gutters. The brand, primary navigation, contextual lists, and account entry form distinct levels; contextual lists remain independently scrollable.

An unframed notebook heading and New note action precede the composer. The composer is the first work surface, followed by a compact notes header and a responsive grid. Note cards use a minimum target width of 360px. The saved notebook virtualizes measured rows while preserving this geometry and single-column mobile layout; the small landing demo uses a regular grid. Keep focused controls, active media, and open item interactions mounted when they leave the viewport. Avoid wrapping major page sections in extra cards.

Responsive rules:

- At 780px and below, use a 68px sticky mobile header plus safe-area inset (with matching `scroll-padding-top` so keyboard focus is not obscured), 20px content gutters (16px at 360px and below), and an off-canvas sidebar up to 340px wide with scrim. Keep the New note command in the header and omit the duplicated heading action and eyebrow on phones. Keep mobile Kanban card headers, inline column-rename forms, and attachment rows sized for 44px touch targets without overflow.
- On phones, editor modes use a full-width segmented row above horizontally scrollable formatting buttons. Keep the attachment picker outside the scrolling group and always visible. The editor uses 16px text, a 204px minimum writing area, and 16px interior gutters. Cards and composer use 22px corners, saved rows have 20px gaps, and section spacing is 24–32px.
- At 600px and below, settings and editing dialogs use bottom-aligned sheets with 26px top corners, scrollable content, safe-area padding, and a sticky close header. Destructive confirmations remain centered. Settings fields are 50px tall; section navigation remains a horizontal rail.
- Mobile notes use one column.
- Kanban columns remain horizontally scrollable on narrow screens; do not collapse them into stacked cards that hide board context.
- The app supports a 320px minimum document width.
- Fixed-format controls need stable dimensions and must not overlap at `390x844`.

The offline connection status uses a readable inline message without a modal or automatic reload. A cold offline launch shows the branded retry page, with four browser-language translations and system light/dark colors. Do not imply that private notes or unsaved drafts are stored offline.

## Components and controls

- Use icon buttons for familiar tool actions and add `aria-label` plus `title` where useful.
- Use official brand marks for branded destinations and authentication. GitHub surfaces use the GitHub mark, never generic Git or fork icons.
- Use icon plus text buttons for clear commands such as save, export, and import.
- Primary commands may have a small solid lower edge and inset highlight for a tactile pressed state. Keep this restrained inside the workspace; the landing CTA is the more expressive version.
- Use segmented controls for mutually exclusive modes such as Write/Preview, Export/Import, and Replace/Merge.
- Use checkboxes for task completion and preserve their optimistic pending behavior.
- Use the styled file picker. Do not expose the browser's raw file input UI.
- Use a menu for item actions, not a row of permanent destructive buttons.
- Use a compact horizontal board tab rail for switching boards, with a matching board list in the Kanban sidebar section.
- Kanban columns are genuine work surfaces and cards are draggable records. The board has a compact board switcher with scroll edge fades, card filter with match counts and an inline no-match notice, gap-centered board-colored insertion lines during drag (omitted for no-op slots), draggable column headers, and explicit move-left/move-right/up/down actions for touch and keyboard users.
- Columns stay on one horizontally scrolling row with 304px desktop tracks and narrower phone tracks. Never squeeze or wrap columns to fit. Keep Add column and left/right scroll controls visible above the rail; the focusable scroll region supports arrow keys and Home/End and shows subtle edge fades when horizontally overflowed. Newly opened column forms and saved columns scroll into view. Native trackpad and touch scrolling stay available, and reduced motion disables animated button scrolling.
- Card dialogs support Markdown Write/Preview for descriptions, task progress badges (`done/total`) on cards and headers, `Cmd/Ctrl+Enter` saving, and nested-confirmed deletion inside the dialog. Card menus also expose Duplicate and Copy card actions, and double-clicking a column title opens inline rename.
- Add card opens a focused, auto-growing inline textarea with a compact action row, optional Keep adding checkbox, Enter submission, Shift+Enter line breaks, and IME composition protection. Pending writes lock the form, failures retain the draft for retry, and successful batch additions clear and refocus the input. Empty columns place Add card directly under the header; their drop target expands while dragging.
- New board, card, and column creation uses the existing dialog and inline-form patterns. Board colors are represented as swatches, not text labels. Keep unsaved board, column, card, and add-card drafts protected by the shared discard confirmation.
- Overflow buttons and right-click surfaces must render the same command set. Current item menus cover notes, attachments, tags, boards, columns, and cards.
- Context menus are viewport-clamped, use `--radius-small`, close on outside interaction or Escape, restore focus to the invoking control, and support Arrow Up/Down plus Home/End navigation. Moving focus between menu items must not scroll the page.
- Portaled context menus opened from a dialog or mobile sidebar remain inside that modal's live focus scope; do not let the portal become inert or escape focus handling.
- Preserve the browser's native context menu for selected text, links, audio, video, and embedded documents when it offers capabilities Fresh does not reproduce.
- Keep cards for notes and genuine media items. Do not nest decorative cards inside other cards.
- Use the shared `ConfirmDialog` before deleting a note, attachment, board, column, card, or passkey. It names the affected content, explains the consequence, initially focuses Cancel, and restores focus when dismissed. Mount a confirmation opened from an existing dialog inside that dialog's focus scope.
- The same confirmation pattern protects unsaved editor changes. Browser leave/reload confirmation uses the native navigation guard.
- Import defaults to Merge with a short explanation. Replace shows an explicit acknowledgement of permanent replacement; disable submission until acknowledged. Require the current editor draft to be saved before restoring; export remains available.
- Empty states explain the current context (new notebook, favorites, tag, or search) and offer a useful next action. Loading and request errors must never appear as a misleading empty notebook.
- Note titles are keyboard-accessible edit buttons. Titles wrap within their cards while favorite and menu actions retain their width.
- Toasts report short success or failure outcomes; do not use them for permanent instructions.
- The whole account row is a settings button. Keep Passkeys, backups, appearance/language, profile controls, and sign-out inside the settings dialog. Its desktop navigation becomes a horizontally scrollable section rail on phones; forms retain 16px mobile fields. Use one dialog focus scope with nested destructive/discard confirmations inside it.
- All interface text and accessible action names use the four-language catalog. Labels may grow in Korean or Japanese; avoid fixed text widths and use intentional wrapping. User-authored names and note text keep their original language.

## Liquid Glass

Liquid Glass is an accent for depth and state, not the background of every component. Current approved uses are:

- Active primary and tag navigation rows.
- Login panel.
- Composer attachment control.
- Backup file picker and its icon/action layers.
- Selected or elevated compact controls where refraction improves hierarchy.

The recipe combines a translucent semantic fill, one bright border, an inset top highlight, a subtle lower lowlight, blur, saturation, and a soft shadow. Preserve readable foreground contrast. Do not stack multiple glass panels on top of each other.

The shared `liquid-glass-surface` treatment follows the lens principles from [Aave's “Building Glass for the Web”](https://aave.com/design/building-glass-for-the-web): live background pixels remain visible through the surface, while a narrow specular rim and restrained tint communicate depth. Keep color dispersion nearly neutral and local to compact controls; do not add broad rainbow gradients or noisy SVG turbulence to individual icons. This CSS treatment is progressive enhancement over a solid semantic fill, so it stays usable in browsers without backdrop filtering.

Any glass component must have a solid fallback under `prefers-reduced-transparency: reduce`. High-contrast mode must remove decorative blur and use a visible border.

When resetting backdrop filtering, place `-webkit-backdrop-filter: none` before the standard `backdrop-filter: none`. The production CSS minifier can otherwise retain only the prefixed reset, leaving Chromium's standard blur active. Verify computed styles in the built preview, including the mobile header and attachment picker.

## Brand and assets

Use the exported bitmap assets in `public/`. The mark is a plump blue soft-cover journal with a clean blank cover, ivory paper edges, a cream ribbon bookmark, and a short sky-blue pencil. Its rounded proportions and matte clay texture provide the cute character. Keep the cover free of facial features and decorative writing lines. It was generated with `openai/gpt-image-2.5-flare` through the user-requested Replicate CLI. The 1024px regular master is `fresh-icon.png`, the navigation mark is `favicon-256x256.png`, and the PWA set includes regular and maskable variants up to 512px. Regular exports have rounded transparent corners; maskable exports retain an opaque icy-blue background and wider safe padding. Preserve the recognizable bound spine, paper edges, writing cue, tactile material, and existing blue palette. The mark must communicate note-taking at small sizes. The prompt and export recipe are recorded in the dated review.

The mark must have separation from its background. The established treatment is the bare rounded mark with a single soft Fresh-blue glow behind it (`--logo-glow`), without stacked borders or rings. Dark mode adjusts image saturation, brightness, and contrast. Do not place the raw mark directly on a same-value background without its glow.

Use `Fresh` in visible product copy. Do not use `freshWrite` or `FreshWrite`. Preserve sufficient whitespace around the mark and keep it a first-level signal on login, desktop navigation, and mobile navigation.

## Editor and rendered content

The composer is a focused tool surface, not a title-and-body form. Users write Markdown in one editor; the first valid H1 becomes the title automatically.

Editor requirements:

- Auto-grow from the responsive minimum to `min(68dvh, 680px)`.
- Switch to internal vertical scrolling only at the maximum.
- Keep Write/Preview state stable and avoid layout jumps.
- Keep formatting tools icon-led and horizontally stable.
- Show selected attachment filenames in styled pending chips.
- Give the composer a compact heading and a short Markdown hint. Keep it mounted during workspace switches, disable editing while saving, and show a dedicated retry state after a preview error.

Rendered Markdown is product UI and must be styled consistently. Maintain deliberate styles for headings, links, inline code, highlighted code blocks, blockquotes, tables, images, horizontal rules, KaTeX, GitHub alerts, tags, nested lists, and tasks.

Task checkboxes are native interaction behavior with custom appearance. They must have hover, active, checked, focus, disabled, and pending states in light and dark themes. Checked tasks use subdued text without hiding content.

## Kanban

Kanban is a dense work surface within `/app`, not a separate marketing-style page. Board tabs scroll horizontally, columns use stable 288px to 320px tracks, and cards remain compact enough for repeated scanning and movement.

- Board color is an identity accent on tabs, headings, and column details; it must not flood the workspace.
- Keep the active board tab in view after board creation and when switching from the sidebar.
- Board, column, and card overflow buttons share their commands with the corresponding right-click surface.
- Card menus expose left/right movement only when a neighboring column exists. Disabled movement remains visible so the menu layout does not jump.
- Desktop and mobile may scroll columns horizontally. Do not shrink cards until their controls or text overlap.
- Drag and drop is an enhancement; edit-dialog column selection and menu movement remain non-pointer alternatives.
- Add card expands to one card-like textarea directly in the column, followed by compact Add card and Cancel controls. Do not surround the field with another decorative panel. Empty columns collapse their spare drop area while composing. Enter submits, Shift+Enter inserts a newline, IME confirmation does not submit, and Escape restores focus to the trigger. Whitespace-only titles are disabled; pending writes lock the draft, and failures retain it with an inline retryable error.

## Motion

Motion intensity is moderate. Most controls use 140 to 180ms transitions and a small pressed state. Note cards may lift by 1px. Do not animate layout dimensions when a transform or opacity transition communicates the same state.

Login is the expressive exception. Its three Fresh-blue sine layers must not move as copies:

- Wave one uses the largest amplitude and fastest cycle, currently 4.8s.
- Wave two moves in the opposing direction with a distinct phase, currently 6.4s.
- Wave three is restrained and slow, currently 9.2s.
- Negative delays keep phases visibly separated on first paint.
- Animate transforms only and keep `will-change` limited to the waves.

All animation and transitions collapse under `prefers-reduced-motion: reduce`. Do not add motion that is required to understand state.

## Accessibility

- Maintain visible `:focus-visible` treatment (including `select` and focusable regions like `[tabindex]`, plus high-contrast `forced-colors` outlines) for buttons, links, inputs, textareas, selects, and summaries.
- All icon-only actions require accessible names.
- Use actual buttons, inputs, links, details, media controls, and headings for their semantics.
- Disabled and loading states must be conveyed beyond color.
- Preserve reduced motion, reduced transparency, and increased contrast media queries.
- Ensure text and controls meet practical contrast in both themes, including note tag pills, danger/status messages, code comments, and explicit `data-theme="light"` / `data-theme="dark"` overrides on the public landing page regardless of OS appearance.
- Do not make hover the only way to discover an essential action.
- Drag targets need a visible focus/active treatment, and card titles must remain actionable without dragging.

## UI verification

Every visual change should be inspected in a real browser at minimum in desktop light, desktop dark, and mobile dark or light at approximately `390x844`. Check login and authenticated states when shared tokens change.

Reject the change if there is horizontal overflow, clipped text, controls that resize from labels or loading states, incoherent overlap, raw browser file controls, blank media, nested decorative cards, glass without fallback, or a light-only hardcoded surface.
