# Product Status

Snapshot date: 2026-12-08. Package version: `0.2.0`. License: Apache-2.0.

This is a status snapshot, not a roadmap promise. Update it when capabilities or maturity materially change.

## Overall state

Fresh is a functioning notebook and personal Kanban workspace with a public landing page, a complete local development path, and Cloudflare deployment configuration. The current main workflow covers Passkey or GitHub sign-in, note creation and editing, Markdown rendering, task updates, filtering, attachments, Kanban boards, and encrypted notebook backup import/export.

The repository is prepared for open source: it has an Apache-2.0 license, public setup documentation, credential examples, ignored local secrets, ignored browser/test output, and exported logo assets.

## Implemented features

| Area                      | Status                  | Current behavior                                                                                                                                                                                                                                                           |
| ------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public landing page       | Implemented             | Guests see the notebook desk and local editor demo; signed-in visits to `/` redirect directly to `/app` on the server                                                                                                                                                      |
| Account settings          | Implemented             | Clickable account row opens profile, language/appearance, Passkeys, and backups; nicknames and private uploaded avatars persist on the account                                                                                                                             |
| Interface languages       | Implemented             | Simplified Chinese, English, Korean, and Japanese; browser negotiation by default, account selection with SSR and refresh persistence                                                                                                                                      |
| GitHub authentication     | Implemented             | Better Auth social sign-in, session cookies, login redirects, sign-out, unconfigured state                                                                                                                                                                                 |
| Passkey authentication    | Implemented             | Better Auth WebAuthn sign-in plus session-bound registration, listing, and deletion                                                                                                                                                                                        |
| Notes                     | Implemented             | Create, edit, delete, favorite, copy Markdown, color accent, timestamps, responsive card grid, overflow and right-click actions                                                                                                                                            |
| Automatic titles          | Implemented             | First valid H1 is title; title H1 is hidden from rendered body; safe fallback title                                                                                                                                                                                        |
| Markdown                  | Implemented             | Breaks, links, emoji, GitHub alerts, tables, KaTeX, syntax highlighting, styled rendered content                                                                                                                                                                           |
| Interactive tasks         | Implemented             | Rendered task checkboxes update the original saved Markdown through the server                                                                                                                                                                                             |
| Tags                      | Implemented             | Extracted from Markdown, deterministic colors, counts, sidebar filtering, right-click filter/copy actions                                                                                                                                                                  |
| Search                    | Implemented             | Debounced server search across the entire owned notebook, including title, Markdown, tags, and attachment filenames; combines with favorites/tags and paginates results                                                                                                    |
| Favorites                 | Implemented             | Server filter, ordering, optimistic list updates                                                                                                                                                                                                                           |
| Pagination                | Implemented             | Automatic infinite loading with a manual Load more fallback; measured virtual rows and bounded body cache; 30-note default page, maximum 100 per request                                                                                                                   |
| Editor                    | Implemented             | Formatting toolbar, Write/Preview modes with error recovery, auto-growing textarea, keyboard save, in-memory draft retention across workspace switches, and unsaved-change confirmation                                                                                    |
| Attachments               | Implemented             | Multiple pending files, 95 MiB limit, R2 storage, ownership checks, consistent open/download/delete menus                                                                                                                                                                  |
| Kanban                    | Implemented             | Owned boards, localized starter columns, board and column reordering (drag column headers or menu actions), editable cards with Markdown Write/Preview, task progress badges (`done/total`), in-dialog delete and `Cmd/Ctrl+Enter` save, duplicate/copy card actions, filterable columns with match ratios and empty-filter notices, full-column card drop targets with gap-centered insertion feedback, scroll edge fades, and compact inline card creation with keyboard/IME support, pending locks, retained error drafts, and discard protection |
| Context menus             | Implemented             | Shared viewport-aware menus for notes, attachments, tags, boards, columns, and cards with keyboard navigation                                                                                                                                                              |
| Media previews            | Implemented             | Images, audio, video, expandable PDFs, styled document/archive/other rows                                                                                                                                                                                                  |
| Media seeking             | Implemented             | Authenticated `HEAD` and single byte-range responses from R2                                                                                                                                                                                                               |
| Encrypted backup export   | Implemented             | Browser-side ZIP plus AES-256-GCM `.freshup` download                                                                                                                                                                                                                      |
| Encrypted backup import   | Implemented             | Password decryption, manifest validation, staged attachment uploads, and atomic idempotent finalization; Merge is the default, Replace requires acknowledgement, and unsaved editor drafts block restore                                                                   |
| Responsive UI             | Implemented             | Compact desktop shell; spacious mobile header and drawer, 20px gutters, 44px touch controls, 50px search/settings fields, larger reading type, one-column notes, and bottom-sheet dialogs |
| Service worker            | Implemented             | Versioned production static-resource caching, four-language offline fallback and connection status, safe waiting updates, and standalone manifest; private data remains network-only |
| Security hardening        | Implemented             | Per-request nonce CSP on HTML pages, strict API/attachment/avatar sandbox CSPs, HSTS (HTTPS), COOP/CORP, Fetch Metadata and Origin isolation before auth, `private, no-store` on dynamic pages and private JSON APIs, static `_headers`, strict Markdown URL protocol filtering, and allowlisted raster avatar delivery |
| Light and dark themes     | Implemented             | System, light, and dark settings plus five action accents, saved to the account and applied on first render                                                                                                                                                                |
| Liquid Glass              | Implemented selectively | Low-dispersion frosted treatment for active navigation, account/settings controls, login, attachment control, backup file picker, and selected Kanban controls                                                                                                             |
| Login motion              | Implemented             | Three distinct sine layers with different paths, phases, amplitudes, directions, and speeds                                                                                                                                                                                |
| Brand assets              | Implemented             | Clean blue clay journal with a pencil and ribbon bookmark, generated with GPT Image 2.5 Flare through Replicate CLI; 1024px master, favicon sizes, PWA icons, maskable icons, web manifest                                                                                 |
| Accessibility preferences | Implemented             | Reduced motion, reduced transparency, increased contrast, visible focus states                                                                                                                                                                                             |

## Current runtime and data state

Kanban columns have no product count cap and remain on a single horizontal rail. The toolbar keeps Add column and scroll buttons visible, keyboard users can navigate the rail with arrows or Home/End, and new columns scroll into view. The inline card composer supports optional continuous addition, growing text input, Enter/Shift+Enter, IME composition, retryable errors, and pending-write locks.

- Cloudflare Worker compatibility date is `2026-07-17` with `nodejs_compat`.
- D1 binding is `DB`, database name is `fresh`, and migrations live in `migrations/`.
- R2 binding is `ATTACHMENTS`, bucket name is `fresh-attachments`.
- Static assets use the `ASSETS` binding.
- Smart placement, Worker logs, and sampled traces are enabled in configuration.
- The current schema includes Better Auth and Passkey tables plus notes, tags, note/tag relations, attachments, backup import receipts, Kanban boards, columns, cards, and account preferences across seven migrations. All seven are applied locally and in production; `0006_empty_orphan.sql` was applied to production before the September 20 mobile/Service Worker release. The remote migration list is clear.
- Backup exports use schema version 2 and include Kanban data. Version 1 imports remain supported, and the compatibility header remains `FRESHUP1`.

Production is live at `https://fresh.pwp.sh`, with `https://fresh.pwp.workers.dev` still attached. The 2026-12-08 release serves Worker version `8eec34bf-f94b-44f0-aafd-54569b45a96c` at 100% traffic (deployed `2026-12-08T14:44:52.507Z` from commit `ae6cb6d`), shipping the UI/UX polish, Kanban board/column reordering and card Markdown preview, mobile layout and static Service Worker, SvelteKit 2 / Wrangler 4 dependency maintenance, and full-stack CSP/header/Fetch Metadata/content security hardening. The preceding production Worker version is `58f73ee7-f7df-4722-bdab-c9fb0ddf02d0` (deployment `1f96e1e2-9f0a-4bf4-9a4d-541c4b3b4513`). Existing custom domain, D1/R2 bindings, and the four production secret bindings were preserved, and remote D1 migrations remain clear (`0` pending).

The initial September 9 release used application commit `3ff60d8` and Worker version `5f57214e-4929-45fd-888d-3ebc7cd8db67`. It verified that D1 had no business tables, applied the first six migrations, created the private `fresh-attachments` R2 bucket, and uploaded the four authentication settings as secrets with a newly generated production signing secret. The temporary secrets file was removed after deployment.

The canonical production GitHub OAuth callback is `https://fresh.pwp.sh/api/auth/callback/github`. The login page's GitHub and Passkey controls are available. Complete provider sign-in and physical Passkey authentication were not repeated during this release's public smoke test. Other environments still require their own Cloudflare resources, credentials, and callback configuration.

## Validation and test baseline

The 2026-12-08 dependency refresh updates all direct packages on the SvelteKit 2 / TypeScript 6 line and refreshes transitive dependencies, with TypeScript intentionally retained at `^6.0.3` (matching `svelte-check`'s peer dependency) and SvelteKit 3 / `@sveltejs/adapter-cloudflare` 9 deferred as a separate breaking framework migration. Key versions are Svelte 5.60.2, SvelteKit 2.70.4, `@sveltejs/adapter-cloudflare` 7.2.10, Vite 8.4.1, Better Auth/Passkey 1.7.30, Markdown-it 15.0.3, KaTeX 0.19.1, Zod 4.6.7, Drizzle ORM 0.45.4, Drizzle Kit 0.31.11, ESLint 10.16.0, Vitest/coverage 5.1.2, Wrangler 4.171.1 (Miniflare 5), Lucide Svelte 1.88.0, and TanStack Svelte Virtual 3.13.58. `development.md` explains the remaining narrow compatibility overrides (`@sveltejs/kit` `cookie` `^1.1.1` and `esbuild` `0.28.2`) and Node.js requirements.

At this snapshot, the following pass locally:

- `npm run check` with 0 Svelte/TypeScript errors and 0 warnings.
- `npm run lint`.
- `npm test -- --maxWorkers=1 --testTimeout=30000 --hookTimeout=30000` with 16 files and 108 tests, including disposable local D1/R2, actual Workers streaming execution, Kanban board/column reordering and task-count parsing, HTTP security headers/Fetch Metadata/Origin isolation, Markdown URL protocol filtering, and Service Worker cache/lifecycle/privacy/localization regressions.
- `npm run build` for the Cloudflare production target.
- Clean `npm ci` and a valid `npm ls --all` dependency tree. `npm audit` drops from 27 vulnerabilities to 2 (`@sveltejs/kit <=3.1.0`, affecting unused form actions, prerendering, and experimental remote functions, whose upstream fix is the deferred SvelteKit 3 major). `npm outdated` reports only `@sveltejs/kit` 3.5.0, `@sveltejs/adapter-cloudflare` 9.0.1, and TypeScript 7.0.2.

Unit coverage currently exercises:

- Markdown rendering, raw HTML blocking, tag extraction, title derivation, title removal, task indexing, and task mutation.
- Attachment classification, filename sanitization, range handling, and Unicode truncation.
- Encrypted backup round-trip, size boundaries, schema relationships, staged atomic import, retries, cleanup, and wrong-password rejection.
- Context-menu viewport alignment, edge flipping, and small-viewport clamping.
- D1 note/tag and Kanban concurrency, limits, board/column/card reordering, compaction, Markdown card task counting, and per-user hydration boundaries.
- Kanban columns beyond the former 12-column cap, concurrent append positions, and 1,002-column backup validation and actual atomic restoration. Columns have no product count cap; existing backup byte budgets still apply.
- Server search beyond the first page, literal wildcard characters, attachment filenames, combined filters, and per-user search isolation.
- Bounded JSON parsing for large Unicode note requests.
- The maximum 100-note page within D1's parameter limit, task/content edit races without stale tag updates, and full-length Unicode Kanban card requests.
- Concurrent attachment upload retries, delayed backup uploads after finalization, exact-length enforcement in Node and Workers, and long supplementary-Unicode backup filenames.
- Long-feed cache count/byte eviction, protected active records, replacement accounting, and batched rehydration order, size limits, and per-user isolation.
- Service Worker static allowlisting, incomplete installation failure, waiting updates, namespace-scoped cleanup, offline navigation localization, server redirect/error preservation, and exclusion of private APIs/data, mutations, ranges, and third-party requests.

Manual browser verification has covered desktop light, desktop dark, and `390x844` mobile layouts, including the public landing page, login waves, logo depth, sidebar selection, editor auto-growth, Passkey management, and overflow behavior. Context-menu verification covers menu-button and native right-click entry points for notes, attachments, tags, board tabs and headers, columns, and cards; per-item command sets and disabled edge movement; Arrow Up/Down, Home/End, Escape, and focus restoration; preserved native menus for links and selected text; and viewport flipping and clamping without document overflow in the production container. A virtual WebAuthn authenticator has also verified registration, sign-out, discoverable Passkey sign-in, `/app` return, and test-credential cleanup.

The 2026-09-10 review additionally exercised the rebuilt landing, login, branded error page, and app in both themes at 1440px and 390px; responsive app widths from 320px to 1440px; full-notebook search and retry; draft retention and discard confirmation; preview failure recovery; locked saving with attachment upload; saved tasks; confirmed note deletion; Kanban creation, card movement, and deletion; encrypted export and actual merge/replace restores with attachment byte verification; mobile navigation and sign-out cancellation while a draft is hidden in Kanban; and reduced motion. No browser runtime errors were observed. This pass used a disposable local D1 session and local R2 data. Real GitHub OAuth and physical passkey devices were not re-tested in this review; earlier virtual WebAuthn coverage above is historical.

The subsequent dependency refresh was verified in the production preview on Node 26.5.0: the public demo renders Markdown, KaTeX, and highlighted code; existing signed sessions remain valid; authenticated notes save, search, and persist tasks; and a virtual WebAuthn authenticator completes passkey registration, sign-out, discoverable sign-in, and deletion using Better Auth 1.7.3. Desktop and mobile theme checks reported no runtime errors. Better Auth's current core/passkey fields match the existing Drizzle schema, so no database migration was required. This verification also used disposable local data; real GitHub OAuth and physical authenticator hardware remain outside this pass.

The first production release reran check, lint, all 58 tests, and the production build successfully. Live HTTP checks verified `/` and `/login` return 200, anonymous `/app` redirects to `/login`, protected notes/Kanban/backup APIs return 401, and an unknown route returns 404. Live Chrome checks covered landing and login at 1440px and 390px in both themes with no overflow, broken images, failed application assets, or runtime errors. The local landing demo previews and saves Markdown without production API writes. Favicon, navigation, PWA, and maskable assets were compared byte-for-byte with the committed files. Production authenticated notebook writes and complete OAuth/passkey sign-in remain outside this public smoke test.

The 2026-09-16 code/dependency review fixes six correctness issues involving concurrent attachment and backup uploads, stale task writes, full-page D1 hydration, Unicode Kanban requests, and truncated uploads. See `review-2026-09-16.md` for triggers and regression coverage. The updated production preview on Node 26.5.0 passes public Markdown/math/highlighting preview and save, signed-session access, authenticated note save/search/task persistence, and virtual Passkey registration, sign-out, discoverable sign-in, and deletion with Better Auth 1.7.5. Desktop light/dark and 390x844 mobile screenshots were inspected; the completed browser pass reported no runtime errors or mobile overflow. An initial Passkey attempt hit a transient local Miniflare proxy `EADDRNOTAVAIL`; the complete rerun passed without code or configuration changes. The disposable local review account was removed afterwards. Real GitHub OAuth, physical passkeys, and production load were not exercised.

The September 17 long-list pass loads 3,000 real local D1 notes through the final Worker build. Chrome mounts at most 22 cards during traversal (5 in the sampled mobile view); the JS heap after GC is 12.14 MiB at the end versus 4.53 MiB initially. Desktop light/dark and mobile dark show no overflow or runtime errors. Error/retry, serialized body rehydration, task persistence, menu keyboard behavior, full-library search/edit, and uninterrupted audio across recycling and workspace switches pass. Detailed measurements and local-environment caveats are in `review-2026-09-16.md`; this is not a production-load or low-end-device guarantee.

The September 18 Kanban pass checks the production Worker preview with a disposable local account: 17-column layout and creation beyond the former cap, arrow/Home/End navigation, Add card focus and continuous addition, multiline/IME input, pending duplicate prevention, error retry, discard confirmation inside the card dialog, filtering, menu movement, drag insertion, and dropping into an empty column. Desktop light/dark and 390x844 mobile captures were inspected. Touch-emulated Chrome horizontal swipes and all four mobile interface languages pass without document or form overflow; touch buttons measure 44px and fields 16px. The completed pass reports no browser runtime errors. This is local Chrome verification, not a physical iOS/Android or production-load test.

The September 20 mobile/Service Worker pass verifies the production preview with a disposable local account. Chrome phone emulation covers all four interface languages at 320, 390, 600, and 780px, plus 1024/1440px checks for the persistent attachment picker. Desktop and mobile light/dark screenshots were inspected, including explicit themes against the opposite OS appearance, the drawer, editor, note cards, Kanban, and settings sheets with embedded Passkeys/backups. Note save/preview/search, task changes, card creation, keyboard dismissal, and real local attachment upload pass. Offline testing verifies the connection banner and retained in-memory draft, static-resource availability, private API network failure, localized cold-navigation fallback, and successful reconnect/retry. Cache inspection after authenticated use finds only shipped static resources. Captures and disposable scripts remain ignored under `output/mobile-review/`. Physical iOS/Android installation and production deployment are outside this local pass.

The production browser lifecycle check also confirms that a newly installed worker waits while an unsaved draft is open, activates after the last page closes, removes old `fresh-static-` caches, and preserves unrelated cache namespaces. Reduced transparency removes computed blur from the mobile header and attachment picker after CSS minification. The completed targeted checks report no browser runtime errors.

After the 2026-12-08 deployment, live HTTP and browser checks on `https://fresh.pwp.sh` confirm: `/` and `/login` return `200` with fresh per-request CSP nonces, `upgrade-insecure-requests`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP: same-origin`, `CORP: same-origin`, `Vary: Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site`, and `Cache-Control: private, no-store`; anonymous `/app` returns `303` to `/login`; `/api/notes` returns `401` with strict `default-src 'none'; frame-ancestors 'none'`; forged cross-site `POST /api/notes` is blocked with `403` before authentication; `/service-worker.js` serves `Cache-Control: no-cache` and scoped worker CSP; and an unknown route returns a branded `404` with CSP. Live browser checks verify zero CSP violations, zero broken images, zero horizontal overflow, active Service Worker registration, enabled Passkey and GitHub controls on `/login`, and local landing-demo task toggling and KaTeX/Markdown preview (`rel="noopener noreferrer"`) with zero production `/api/*` writes.

After the September 20 deployment, live checks on `fresh.pwp.sh` confirm public page 200s, anonymous `/app` redirection to `/login`, protected API 401s, and an unknown-page 404. The served Service Worker, manifest, and sampled icons match the local build byte-for-byte. Live Chrome checks pass at 390px and 1440px in light/dark themes with no overflow, broken images, failed assets, or browser runtime errors. The public demo previews and saves locally with zero production API writes. The production Service Worker activates at root scope, caches only shipped static resources, serves an offline fallback, leaves private API requests network-only, and reconnects successfully to login. Release artifacts remain ignored under `output/mobile-release/`; authenticated production notebook writes were not part of this public smoke test.

## Known scope and limitations

- Interface preferences and profile avatars are separate from the notebook backup format. Backups continue to contain notes, boards, and their attachments only.
- GitHub remains the account-bootstrap provider. Email/password and other OAuth providers are disabled or not configured.
- Search uses SQLite substring matching, with ASCII case folding and literal non-ASCII matching. It is not an indexed full-text search; very large libraries may need a dedicated index.
- The virtual notebook mounts nearby rows and active interactions. Browser Find only sees mounted content; use notebook search for the full library. Cache limits are soft for visible/edited/playing records, and lightweight IDs/geometry still grow with the visited feed. Server pagination remains offset-based and is not a snapshot across concurrent writes.
- Editor drafts survive switching between Notes and Kanban during a visit, but are not persisted across reloads or browser restarts.
- Kanban columns remain on a horizontal rail without a product count cap. The current client renders all columns, so extremely wide boards still depend on browser memory and rendering capacity; this is not an infinite-memory guarantee.
- Tags are generated from note content; there is no standalone tag editor or rename/delete workflow.
- Notes are private to an account. Sharing, collaboration, public links, and multi-user note editing are not implemented.
- Service Worker support caches static assets and shows a retry page on offline navigation. Private notes still require a network connection; there is no offline-first synchronization or conflict resolution. In-memory drafts are not persisted across reloads.
- The editor is Markdown with a formatting toolbar and preview, not a contenteditable WYSIWYG editor.
- Raw HTML in Markdown is intentionally disabled.
- Backup import is browser-memory bound and capped at 512 MiB.
- Attachments are capped at 95 MiB each.
- The repository currently has unit tests but no committed browser end-to-end suite or GitHub Actions workflow.
- There are no release tags in the repository at this snapshot.

Do not describe any item in this section as implemented until code, tests, and this status document are updated together.

## Recent completed milestones

- Migrated the workspace to SvelteKit and Cloudflare Worker deployment.
- Added D1 attachment metadata and R2 file storage.
- Rebuilt the notebook experience around an H1-derived title and a single Markdown composer.
- Added styled attachment selection and rich media presentation.
- Added interactive rendered task updates.
- Added encrypted `.freshup` backup merge and replace flows.
- Hardened backup restore with staged uploads, atomic D1 finalization, retry receipts, phase leases, and stale-session cleanup.
- Renamed and rebranded the product from freshWrite to Fresh with a complete icon set.
- Added responsive light/dark design tokens, restrained Liquid Glass, layered logo treatment, and distinct login sine motion.
- Added a product-led public landing page, moved the private notebook to `/app`, and added Passkey login and device management.
- Added Apache-2.0 licensing and refreshed the public README.
- Added owned Kanban boards, columns, cards, and unified keyboard-accessible context menus across workspace items.
- Replaced the landing Markdown mock with a non-persistent interactive demo that reuses the production note composer, note card, attachment presentation, and rendering pipeline.
- Rebuilt the landing as a cute notebook desk, unified tactile surfaces across all pages, introduced the blue clay journal mark, and addressed search, draft loss, preview recovery, and destructive-action clarity in the September product/design review.

## Status update checklist

When updating this document, confirm the package version, license, bindings, migration count, feature matrix, limits, automated test count, visual QA matrix, known limitations, and external-resource assumptions against the current repository.
