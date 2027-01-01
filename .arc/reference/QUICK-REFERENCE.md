# Quick Reference - CineXplorer

**Version**: 1.2 | **Updated**: 2026-10-30 | **Location**: `.arc/reference/`

## About This Reference Directory

**Read every session:**

- `DEVELOPMENT-RULES.md` (constitution/) - Rules and quality standards
- `QUICK-REFERENCE.md` (this file) - Environment and commands
- The work unit's `SESSION-NOTES.md` (`.arc/user/{identity}/{name}/`, gitignored) - Where the work stands and the
  next action

**Key documentation:**

- `constitution/` - Project principles (META-PRD, TECHNICAL-OVERVIEW, DEVELOPMENT-RULES)
- `adr/` - Architecture decision records (significant design decisions with context)
- `workflows/` - Core process guides (0_define-constitution.md, 1a_draft-design.md, 1_create-prd.md,
  2_generate-tasks.md, 3_process-task-loop.md)
- `workflows/supplemental/` - Supporting workflows (atomic-commit.md, session-handoff.md, manage-incidental-work.md)
- `strategies/` - Technical approaches (testing methodology, type safety, ADR methodology)
- `agent/` - AI-specific guidance (AGENTS.md, CLAUDE.md)

---

## Environment & Path Context

**Repository Root**: the checkout's top level (`git rev-parse --show-toplevel`)
**All commands in this document assume you are at repository root unless otherwise specified.**

**Expected environment:**

- **Docker:** this checkout's own Compose project. On the primary, 5 containers (backend, frontend, redis, caddy,
  postgres); in a linked worktree, 5 while its browsable stack runs, 3 (backend, redis, postgres) while its test
  stack runs, none otherwise
  ([worktree-sessions.md](workflows/supplemental/worktree-sessions.md))
- **Backend venv:** `.venv-backend/bin/` on Python 3.13 (built with `uv`), with ruff and pytest, synced from the
  hashed development lock ([Backend Dependencies](#backend-dependencies))

### Critical Path Reference

| Resource       | Location from Repo Root             | Why It Matters                     |
| -------------- | ----------------------------------- | ---------------------------------- |
| .arc docs      | `.arc/`                             | Documentation                      |
| Backend code   | `backend/apps/`, `backend/config/`  | Type checking, linting targets     |
| Backend venv   | `.venv-backend/bin/`                | Host tools (ruff, pytest)          |
| Docker Compose | `infrastructure/docker-compose.yml` | Required for all Docker operations |
| Frontend code  | `frontend/src/`                     | Frontend operations                |

**Working Directory Note**: Run commands from the repository root. From `backend/` or `frontend/`, adjust each path
by one level.

### Worktree Commands

Create an isolated checkout from the primary; see [worktree sessions](workflows/supplemental/worktree-sessions.md)
for provisioning, browser setup and removal:

```bash
node scripts/worktree.mjs create fix/example --no-install
node scripts/worktree.mjs overlap frontend/src/hooks/useAuth.ts frontend/src/pages/user/
```

`overlap` runs from any checkout, including a subdirectory. Its literal file or directory paths are relative to the
repository root; `.` selects everything. For every other registered worktree it lists committed touches separately
from staged, unstaged and untracked edits; ignored files are excluded. Committed touches are non-merge commits
reachable from that checkout's HEAD but absent from the locally fetched `origin/main`, even if later reverted.
Fetch before running when the comparison needs current remote history; the command itself never fetches or changes
files.

A committed `tasks-{name}.md` under `.arc/active/`, matching the branch's `{type}/{name}`, marks a work unit.
Inherited unrelated task lists do not; other branches are errands, with primary and detached trees labelled
separately. The report is advisory: overlap still exits 0; usage or Git errors exit non-zero.

### Network Architecture & Ports

**Container Network:**

```
Browser → Caddy Proxy (8444) → Backend (8000) HTTPS
                             → Frontend (5173) HTTP
```

**Direct Access Ports:**

- **Backend API**: `https://localhost:8000` (direct HTTPS access, self-signed cert)
- **Frontend Dev Server**: `http://localhost:5173` (Vite dev server)
- **Caddy Proxy**: `https://localhost:8444` (unified entry point, production-like)

These are the primary's ports. A worktree publishes only Caddy on `127.0.0.1:{SITE_PORT}` from
`infrastructure/.env`; `node scripts/worktree.mjs browse` prints its address. Its frontend calls its own API at
that origin plus `/api`; its backend, database and Redis have no published ports.

**For Testing/Development:**

- **API Testing (curl/Postman)**: Use `https://localhost:8000` with `-k` flag (skip cert verification)
- **Browser Testing**: Use `https://localhost:8444` (Caddy proxy, handles CORS)
- **Frontend Development**: Use `http://localhost:5173` (hot reload, dev tools)

**Important Notes:**

- Backend serves HTTPS only (self-signed cert in development)
- Frontend `.env` has `VITE_BASE_API_URL="https://localhost:8444/api"` (includes `/api` prefix)
- All API endpoints are relative to `/api/` (e.g., `/movies/discover`, not `/api/movies/discover`)
- The backend reaches Redis by service name (`redis:6379`); the primary also publishes 6379 on the host, and a
  worktree's test stack publishes no ports, and its browser mode publishes only Caddy

### Console Logging for AI Debugging

Browser console logs automatically captured to `backend/logs/frontend.log` in development.

```bash
# Read logs
cat backend/logs/frontend.log

# Clear logs
rm backend/logs/frontend.log

# Tail in real-time
tail -f backend/logs/frontend.log
```

---

## Command Patterns

All commands shown from **repository root**.
If you're in a subdirectory, adjust paths accordingly.

### Type Checking (Python)

```bash
# Fast: Pyright via npx (works from any directory with correct paths)
# IMPORTANT: Always use directories or no args - NOT individual files
# Individual files may use default settings instead of pyrightconfig.json
npx pyright backend/apps/ backend/config/ --project backend

# From backend/ directory (uses pyrightconfig.json include list)
npx pyright

# Comprehensive: Type check script with per-app reporting
.venv-backend/bin/python backend/scripts/type_check.py
```

### Linting (Python)

```bash
# Host venv (FAST with auto-fix) - Recommended for development
.venv-backend/bin/ruff check backend/apps/ backend/config/ --fix

# Formatter (CI fails on unformatted backend files)
.venv-backend/bin/ruff format backend/

# Docker (consistent across environments)
docker compose -f infrastructure/docker-compose.yml exec backend ruff check apps/ config/ --fix

# Note: From inside backend/ directory, use apps/ not backend/apps/
```

### Backend Dependencies

The `.in` files in `backend/requirements/` are what you edit; each has a hashed lock beside it (`req.txt`,
`req.prod.txt`, `req.dev.txt`) that the images and CI install. `req.dev.in` and `req.prod.in` include `req.in`, so
the development and production locks pin shared packages to the same versions. CI fails when a lock no longer matches
its inputs, or when a locked package has a known vulnerability.

```bash
# After editing an .in file: regenerate the locks, then rebuild the backend image
backend/requirements/lock.sh
docker compose -f infrastructure/docker-compose.yml build backend

# Sync the host venv with the development lock
uv pip sync backend/requirements/req.dev.txt --python .venv-backend/bin/python --require-hashes

# Check the locks for known vulnerabilities (CI runs the same, less the exemptions ci.yml explains)
.venv-backend/bin/pip-audit --require-hashes --disable-pip -r backend/requirements/req.prod.txt -r backend/requirements/req.dev.txt
```

### Testing (Backend)

**CRITICAL: Tests MUST run via Docker** (require PostgreSQL + Redis)

**Test Runner**: pytest with parallel execution enabled by default via pytest-xdist, capped at 4 workers
(`--maxprocesses 4` in `backend/pyproject.toml`; `-n auto` alone would start one per core).
`backend/config/settings_test.py` uses a fast password hasher for test users. Measure runtime and container memory
with the current suite when sizing a run.

```bash
# Run all tests (parallel execution is automatic, 4 workers)
docker compose -f infrastructure/docker-compose.yml exec backend nice -n 15 pytest apps/

# Sequential execution (for debugging test isolation issues)
docker compose -f infrastructure/docker-compose.yml exec backend nice -n 15 pytest apps/ -n 0

# With coverage (full app)
docker compose -f infrastructure/docker-compose.yml exec backend nice -n 15 pytest --cov=apps --cov-report=term-missing apps/

# With coverage (specific modules - use Python module paths, NOT file paths)
docker compose -f infrastructure/docker-compose.yml exec backend nice -n 15 pytest --cov=apps.authentication.api --cov=apps.authentication.middleware --cov-report=term-missing apps/authentication/tests/

# IMPORTANT: Coverage uses Python module notation
# ✅ Correct:   --cov=apps.authentication.api (module path)
# ❌ Incorrect: --cov=apps/authentication/api.py (file path - will fail)
```

### End-to-End Smoke Tests

From the checkout's root, `stack-check` builds a throwaway stack with its own database, seeded account and discarded
mail, runs the specs and removes the stack, as CI does:

```bash
arc-offload node scripts/stack-check.mjs e2e
# Only the affected flow; arguments pass to Playwright
arc-offload node scripts/stack-check.mjs e2e e2e/browse.spec.ts
# In Playwright's WebKit or Firefox; the flag goes straight after e2e, where routing looks for it
arc-offload node scripts/stack-check.mjs e2e --browser=webkit e2e/browse.spec.ts
```

The machine it runs on needs Linux, a running container engine with Docker Compose, `openssl`, `curl`, frontend
dependencies (`npm ci` in `frontend/`) and the system libraries the run's browser loads; `stack-check` downloads that
browser itself. When something is missing it exits 75 after one `stack-check:` line naming it.

To iterate on one spec, use a worktree's browsable stack, which stays up between runs; `arc-offload` runs this form only
on the machine with the stack. The primary stack sends real verification mail. From the worktree root:

```bash
node scripts/worktree.mjs browse
# Prints https://localhost:{SITE_PORT}; use SITE_PORT from infrastructure/.env below
cd frontend
E2E_BASE_URL=https://localhost:{SITE_PORT} arc-offload npm run test:e2e -- e2e/browse.spec.ts
```

The Chromium specs use catalogue fixtures locally and have no test retries. `browse.spec.ts` also keeps Search's
first row drawn while any of it shows under a long query at 320px, locally only. `library.spec.ts` covers the
signed-in Watchlist, Library and History journey, and the size and colors of the Library's filters, locally only.
`list-order.spec.ts` covers Next Up and Favorites, mark reversal, order after reload and on Home, and a focused
poster's whole focus ring in the row. It skips staging and also runs once each in WebKit and Firefox before merge.
`demo.spec.ts` starts demos on Home, a film page and Sign in, and follows them in two tabs, to a new account, out and past
their end. It skips staging, and also runs once each in WebKit and Firefox before merge.
`legal-pages.spec.ts` checks the public pages from the Home footer,
privacy section links, and phone-width overflow. `search-suggestions.spec.ts` finds and opens a film from the bar's
suggestions, signed out, by keyboard at desktop width and by touch at 360×800. Journeys scan reached pages with axe;
the tracking journey also scans the entry dialog, and rating checks scan the phone's film controls sheet. `scanPage`
waits for finite motion inside dialogs and notification regions before its audit. `background.spec.ts` checks startup
backgrounds, the CSS fallback without JavaScript, and mode and palette changes. At 360×800,
six specs check the phone shell. `phone-bottom-bar.spec.ts` has the links, sign-in return and current mark,
`phone-top-bar.spec.ts` the search, account and Log controls, `phone-width.spec.ts` content and footer clearance, and
`phone-notices.spec.ts` notices and Back to top, including while the filter sheet is open. `phone-fold.spec.ts`
covers folding and focus transfer, in landscape and on tablets too. `phone-fold-holds.spec.ts` checks what keeps
the bars open, including Sort and search.
Tracking journeys run at 1280px with mouse
or keyboard and 390px with touch, opening the film controls sheet for Watchlist. Rating checks cover the first
click/tap, cancelled touch and clearing: by a second tap on touch at 390px (in the sheet) and 1280px, the stars
cleared while the save is held, and by "Clear rating" from the keyboard, before any hover, with a mouse at 1280, 360
and 800px, where the focused star draws the ring token's 2px ring 2px clear and focus passes to the first star, then on
with the controls across a breakpoint, settling below the bar. Under a long title, an 800×300 menu opened from the
keyboard shows the focused Watched and its ring inside it, and Review or log closed by Escape after narrowing from
1280px to 390px returns focus to the controls button below the bar.
At 800px a notice from a menu open low follows just above the menu and its button as the page scrolls. From a
menu open high it rests 12px above the open bottom bar, with Undo in reach. At 800×460, 844×390 (also under a long
title) and 800×300, ten readings during scroll check the priority of what a notice clears: the menu, its button,
the two bars at their open positions, then the gap from the menu and button. At 390×205 under a long title, the
modal sheet gives bar overlap no penalty, and its stars take a press while a notice shows at the window's top.
These two specs create and clean up isolated development records, keeping authentication and writes real. Their
catalogue fixtures read persisted tracking state. They inherit the checkout's Compose project and CI's overrides,
and skip staging.
The local-only `card-layout.spec.ts` checks the poster and single metadata line at 194px and 138px, the hover outline
and reduced-motion zoom behavior, pointer targets, the poster, place badge and list action clear of the header as Tab
reaches them on a card it half covers, the place badge's focus halo, and a press on one badge that ends another's edit.
`card-touch.spec.ts` checks touch targets, including the Next Up badge opening its field in one tap, a part-shown card
brought whole as it opens and its field kept in the row when that tap ends another film's edit, long placeholder titles
clear of the corner controls on touch cards, the open touch menu's scan and fit inside a 320px window with a long
title, and its place at its own poster's left edge, at the right one in the last column, and only as far from either as
the window takes. `card-placeholder.spec.ts` checks long titles printed whole
on a 138px card's placeholder at the usual and twice the usual default text size. `card-title.spec.ts` checks hover
timing, a pointer resting in the gap beside the poster, keyboard focus and scrolling, keyboard focus keeping a title the
pointer leaves or a scroll brings posters or controls under a resting pointer, one resting since the page loaded
included, a title open under the pointer kept as Tab scrolls its poster into view, tooltip handoff and dismissal, one
Escape cancelling a Next Up place while a title or a control's name shows, title wrapping, and a long title shown whole
in a window too short for it above or below its poster, which Escape closes under a resting pointer, a press there then
opening the film.
`card-sizes.spec.ts` checks phone and desktop columns and Explore's row
spacing and total grid height after a resize. `home-watchlist.spec.ts` serves a stand-in still and checks image
selection by width and density, a focused poster's whole focus ring in Home's row, Log's focus returned in view, and
focus Home moves, keeps or returns clear of the header after a lost lead, a failed read, a late reorder and a first
film gaining its still, Home's greeting or hidden heading shown as it takes keyboard focus, and the columns of Home's
recent viewings and opening weeks at 820px and 1280px. The narrow row stays on its last page after scrolling to the end
and resizing. At 1280px, arrows appear on edges with more films, page by whole cards, hand keyboard focus to the first
whole poster with its ring in view when Next reaches the end, and keep a quick second click there from opening or
changing the film beneath. `home-watchlist-panel.spec.ts` checks panel sizing, including after a resize across 1024px,
whole genres and long titles.
The local-only `phone-dialogs.spec.ts` walks the log, delete, email and password dialogs through their states at 16px and
24px default text in Chromium. It checks the dialogs' room and held top edge, their wider layouts at 820px, the
review box's growth and scrolling, and the backdrops for the small dialogs, Arrange and the film pop-up.
The local-only `filter-sheet.spec.ts` and `filter-popup.spec.ts` check Explore's phone sheet and tablet pop-up.
`filter-row.spec.ts` covers the wide row and its joined pop-ups. Their fit cases use Chromium locally at 12, 16, 20
and 24px default text. The sheet spec also uses a Chromium mobile touch context to check films behind a pinned page
and scroll position on release.
The local-only `still-placement.spec.ts` serves a still with a mark at its aim and reads the mark's place from a
screenshot, on the film page at 390px, 800px, 1280px and 1920px and on Home's large card at 390px and 1280px, before and
after a resize.
`movie-detail.spec.ts` opens a film from filtered Browse and follows Back to Results to the same filters on both
targets. Its artwork and scroll navigation cases skip staging. The local catalogue serves full detail under each
film's own ID and title, and `serveFilmImages` supplies stand-in stills, posters and people photos, including a
held or failed still. Desktop checks at 1280px cover reserved still space and edges, poster alignment and overlap,
the panel under the poster, the credit line between the title and the year, facts to the right, whole credit names as
links, the longest crew name in full, each person in the cast and crew rows as one Tab stop, the panel's three
equal-width mark buttons with circles over labels, and Review or log's mouse height. Axe scans run in both color
modes, the band grows at 1600px and 2560px, and a failed still leaves the back link first. At 820px and 1280px the
arrows of the cast and crew rows lie beside the portraits, and at 390px "Cinematography" breaks with a hyphen.
At 390px and 3× scale, the spec checks the cropped `w1280` band, the back link over it and poster overlapping it,
wrapping genres, the credit line under the title, overview expansion and collapse, touch targets, cast snapping and
the longest crew name in full. The button under the overview opens a sheet resting on the window's foot at full
width, with four mark controls above touch-sized stars and focus on Watched. Widening to 800px closes the sheet,
restores button focus and leaves the page exposed and scrollable. The tablet checks cover the 260px band, facts under
the poster, the credits band with a writer counted and named again at 1280px, the back link's arrow alone, the button
under the overview, the open menu under its button, 360px wide and inside the window, with its four mark controls,
and cast and crew arrow sizes. Axe scans cover the phone page, open sheet and tablet page. Separate cases check a
long director name at 1024px and 1280px, a writer counted at 800px and named again at 1280px, and merged credits that
wrap at 800px when the label or
count cannot fit. At 1280px, a touch case checks control and arrow sizes and a film change resets scroll and the people
rows. At 390px a long unbroken tagline leaves the page no wider than its body, and blank texts leave no row.
Reselecting the same film preserves the page position. The focused back link's ring rests on a halo of the page's
colour at 1280px and 390px, standing out from it at 3:1, in both modes at 1280px; the poster loads `w342` at 1.5× scale
and `w500` at 2×, and narrowing from 1280px to 390px leaves the focused controls button in view; focus moved by
widening, or by Escape from a menu under the bar, rests below the bar, its ring whole. Focus on More on TMDB
settles below the bar as a 390×844 window turns to 844×390, Show less and its ring stay in view after Tab and Enter
on Read more at 390×720, and a people row's arrow that goes out of reach, at the row's end or on narrowing from 1280px,
hands focus to the first person wholly in view. A press on someone at a row's edge opens them, and a quick second click
where an arrow has just gone does nothing. At 1280px the full film's directors and its writers are too long for one line
together, and an overlong pair of each shows its first name and +1.
`person-page.spec.ts` goes from Explore to a film, by a name in each place to that person and on to another film, by
mouse, keyboard and touch. It checks the person's page at 1280px, 800px, 390px and 360px, full and nearly empty, its
biography, "Known for" by keyboard and mouse, and a grid of 200 films. `back-steps.spec.ts` checks that "Back" lands on
the link pressed at each step of a walk between films and people, within 2px of its old height and focused, then returns
to Explore as it was. Run it once each in WebKit and Firefox before merge. Both skip staging.
`text-size.spec.ts` starts Chromium with default text sizes from 12px to 24px, locally only. It checks that breakpoints
and text follow the size, that Arrange's rows, the Library's heading, a card's touch menu, History, the sign-in forms
and the log dialog hold on a phone, and that links outside running text stay at least 24px tall.
Setting `VITEST_EXTRA_TEXT_SIZE=12` adds a size for one run; `arc-offload` forwards names with that prefix. A few cases
state what happens at their own sizes only, such as a row that wraps or ten films across, and fail at a size where it
doesn't: read such a failure before taking it for a fault.
`footer.spec.ts` checks the footer locally in Chromium: its rows on each side of `lg`, its edges against the page's, its
height in every palette, its fit from 320px to 1920px at 12px to 24px text, its press areas, and Back to top and notices
standing clear of it at the end of Explore and the Library. Run those last cases in WebKit and Firefox too before merge.
`page-opening.spec.ts` holds replies and pictures back locally to check how pages open and return: the footer out of view
while a page waits, where the page stands, what fades, and reduced motion. Run it in WebKit and Firefox too before merge.
`film-early.spec.ts` checks locally when a pointer resting on a poster asks for its film, and that a press takes the
request over. Run it in WebKit and Firefox too before merge.
`press-areas.spec.ts` presses just outside small controls locally in Chromium. It checks the expanded hit areas
and their clearance from surrounding controls, including in Arrange, forms, dialogs, notices and the arrows of a row.
`notice-fit.spec.ts` checks notice wrapping, actions, stack height and placement locally in Chromium.
`notice-keyboard.spec.ts` checks focus travel and Undo in Arrange and the phone's film pop-up locally in Chromium,
WebKit and Firefox.
At 360px, `phone-width.spec.ts` checks page,
button and sheet bounds and scans the page and sheet with axe on both targets, using the full fixture locally and the
first Browse film on staging. Local cases see three cast entries and part of a fourth at 360px and 390px. The cast row
in `page-width.spec.ts` overflows horizontally without a scrollbar at 1280px. That case alone skips staging in the spec.
CI requires the suite through
`ci-ok`; staging skips registration and the saved-film journey and runs after deployment. See the
[testing strategy](strategies/project/strategy-testing-methodology.md#e2e-best-practices) for staging credentials,
artifacts, the accessibility baseline, and resetting the local registration limit.

### Linting (Frontend)

```bash
# On host Node (any checkout)
(cd frontend && arc-offload npm run lint)

# Single-file fixes (from frontend/)
npx eslint --fix <file>
npx prettier --write <file>
npx vitest run -u <file>

# Via Docker (the primary's frontend container)
docker compose -f infrastructure/docker-compose.yml exec frontend nice -n 15 npm run lint

# Whole-repository autofix (about 1.5 GB)
docker compose -f infrastructure/docker-compose.yml exec frontend nice -n 15 npm run lint -- --fix
```

Run single-file fixers directly so they write to the current checkout. Follow local memory rules for
whole-repository autofix, whether it runs on host Node or in Docker. When local capacity is limited, run the lint
check through `arc-offload` and fix the files it reports one at a time.

### Type Checking (Frontend)

**CRITICAL: NEVER use `npx tsc` directly on individual files** - This bypasses project references and uses incorrect
module resolution.

```bash
# CORRECT: Use npm script (runs tsc -b with project references), after `npm run typegen`
# On host Node (any checkout)
(cd frontend && arc-offload npm run type-check)
# Via Docker (the primary's frontend container)
docker compose -f infrastructure/docker-compose.yml exec frontend nice -n 15 npm run type-check

# WRONG: Direct tsc invocation - DO NOT USE
# npx tsc --noEmit src/some-file.tsx  ❌ INCORRECT
# npx tsc <file>                       ❌ INCORRECT
```

**Why:** Project uses TypeScript project references (`tsconfig.json` → `tsconfig.app.json`). Direct `tsc` calls bypass
this and produce false errors.

### Chakra UI Type Generation

**Run after modifying theme recipes** (variants, sizes, etc.) to regenerate component types:

```bash
# From frontend directory (preferred - uses installed CLI)
npm run typegen

# Or via npx (downloads CLI if not installed)
npx @chakra-ui/cli typegen ./src/theme/index.ts
```

**Why:** Custom recipe variants (e.g., Badge "success", Button "secondary") need type generation to be recognized by
TypeScript. Without this, you'll get errors like `Type '"success"' is not assignable to type...`

**Note:** CI runs `npm run typegen` automatically before type-check. Generated types are written to
`node_modules/@chakra-ui/react/dist/types/styled-system/generated/` and are not committed.

### API Type Generation (OpenAPI → TypeScript)

**Run after modifying backend API files** (`api.py`, `schemas.py`) to regenerate frontend types:

```bash
# Regenerate types: exports the schema from this checkout's own backend container (the primary's
# full stack, or a worktree's stack in test or browser mode), then generates src/types/api.ts
npm run generate-types --prefix frontend

# Check for uncommitted changes
git diff -- frontend/openapi.json frontend/src/types/api.ts
```

**Why:** Frontend types are generated from the backend's OpenAPI schema. CI verifies types match the schema -
if you modify backend APIs without regenerating types, CI will fail the "check for type drift" step.

**When to run:** Before creating PRs when backend API changes are involved. See also
[archive-completed.md](workflows/supplemental/archive-completed.md) Step 1b for pre-PR checklist.

### Markdown Linting

**⚠️ Run from repo root** - Config file (`.markdownlint-cli2.jsonc`) must be discoverable

```bash
# Check all files
npx markdownlint-cli2 "README.md" ".arc/**/*.md"

# Auto-fix all files
npx markdownlint-cli2 --fix "README.md" ".arc/**/*.md"

# Check single file only (bypass config globs)
npx markdownlint-cli2 --no-globs "path/to/file.md"

# Auto-fix single file only
npx markdownlint-cli2 --fix --no-globs "path/to/file.md"

# Fix table formatting (MD060 violations)
npx --yes markdown-table-prettify < input.md > output.md
# Or use VS Code extension: "Markdown Table Prettifier" (Ctrl+Shift+P → "Prettify tables")
```

**Important:**

- Without `--no-globs`, markdownlint-cli2 processes config globs **in addition to** specified files
- Use `--no-globs` when checking/fixing individual files to avoid processing entire workspace
- VS Code extension uses separate config (`.markdownlint.jsonc`)
- `markdownlint-cli2 --fix` does NOT fix MD060 (table alignment) - use `markdown-table-prettify` instead

---

## Quality Gate Commands

The full command set: the verification run, and the wider run when the affected surface calls for one
(DEVELOPMENT-RULES § Quality Gates). A task runs only its own checks; CI runs the full set on every pull request.

Run frontend checks through `arc-offload` from `frontend/`. The pool places eligible checks locally or on a
registered runner and applies that location's resource policy, including CPU priority, Node heap and
`VITEST_MAX_WORKERS` limits. Keep the pool's worker settings. End-to-end specs run through `stack-check` from the
checkout's root, locally or on a registered runner; against a worktree's browsable stack they run only locally.
The registered script names are `test` (test class), `type-check` and `lint` (build class), and
`verify-contrast` (light class). npm's `-s` and `--silent` options and trailing script arguments retain those
classes. Other scripts, such as `test:coverage` and `test:e2e`, use the catch-all without a recorded peak and run
alone through `arc-offload`.

```bash
# From frontend/; typegen is a prerequisite for type-check
arc-offload npm run test              # npm test is also accepted
npm run typegen
arc-offload npm run type-check
arc-offload npm run lint
arc-offload npm run verify-contrast
```

Backend pytest stays in the container with `nice -n 15`. Set the priority on the command passed to
`docker compose exec`. The runtime starts the container process independently of the Compose client.
Container memory limits come from the Compose `mem_limit` settings in `infrastructure/docker-compose.yml` and
`infrastructure/docker-compose.worktree.yml`.

```bash
# 1. Backend Tests (parallel execution enabled by default)
docker compose -f infrastructure/docker-compose.yml exec backend nice -n 15 pytest apps/

# 2. Frontend Tests (host Node)
(cd frontend && arc-offload npm run test)

# 3. Backend Linting (with auto-fix)
.venv-backend/bin/ruff check backend/apps/ backend/config/ --fix

# 4. Frontend Linting (host Node)
(cd frontend && arc-offload npm run lint)

# 5. TypeScript Type Checking (host Node, after typegen)
(cd frontend && arc-offload npm run type-check)

# 6. Python Type Safety
npx pyright backend/apps/ backend/config/ --project backend

# 7. Markdown Linting (with auto-fix)
npx markdownlint-cli2 --fix "README.md" ".arc/**/*.md"

# 8. End-to-End Smoke Tests, from the checkout's root (builds and removes its own stack)
arc-offload node scripts/stack-check.mjs e2e
```

---

## Docker Operations

```bash
# Check container status (this checkout's own project)
docker compose -f infrastructure/docker-compose.yml ps

# View logs
docker compose -f infrastructure/docker-compose.yml logs backend
docker compose -f infrastructure/docker-compose.yml logs frontend

# Follow logs (real-time)
docker compose -f infrastructure/docker-compose.yml logs -f backend

# Shell access
docker compose -f infrastructure/docker-compose.yml exec backend bash
docker compose -f infrastructure/docker-compose.yml exec frontend sh

# Rebuild after dependency changes
docker compose -f infrastructure/docker-compose.yml up --build

# Start services
docker compose -f infrastructure/docker-compose.yml up -d

# Stop services
docker compose -f infrastructure/docker-compose.yml down
```

---

## Movie Blacklist Operations

The blacklist's source of truth is `backend/apps/movie/data/blacklist.csv`: one row per TMDB movie ID
(`tmdb_id,reason,source`), sorted by ID, with no titles or other TMDB content. Change it in a pull request; the admin
shows the table read-only, and `sync_blacklist` loads the file.

- **Source:** `rule:{name}` rows belong to a rule in `apps/movie/services/data_quality/blacklist_rules.py`, which
  rewrites them; `hand:{how-it-was-found}-{yyyy-mm}` rows are reviewed picks, kept as they are. An ID appears once,
  and a hand pick keeps it when a rule also matches.
- **Add a hand pick:** add a row in ID order, with a reason and a `hand:` source, then sync.
- **Add or change a rule:** edit `RULES`, regenerate, and review the file's diff.
- **Sync** at dev setup, after any database reset, and in every deploy. It adds, removes and re-words rows to match
  the file, refuses a malformed file without changing anything, and clears the cached blacklist.

```bash
# Rewrite the rule rows from TMDB (hand picks are untouched; the file is written only if every query succeeds)
docker compose -f infrastructure/docker-compose.yml exec backend python manage.py regenerate_blacklist

# Load the file into the database
docker compose -f infrastructure/docker-compose.yml exec backend python manage.py sync_blacklist
```

### Reset the Dev Database

Dump it first, outside `/tmp`, and check the dump isn't empty before removing anything.

```bash
C="-f infrastructure/docker-compose.yml"
mkdir -p ~/dev/backups
docker compose $C exec -T dev-db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' \
  > ~/dev/backups/cinexplorer-dev-$(date +%F-%H%M).dump
ls -l ~/dev/backups/

docker compose $C stop backend
docker compose $C rm -sf dev-db
docker volume rm infrastructure_dev-db-data
docker compose $C up -d --wait dev-db
docker compose $C up -d backend
docker compose $C exec backend python manage.py migrate
docker compose $C exec backend python manage.py sync_blacklist
docker compose $C exec backend python manage.py store_demo_films
```

`store_demo_films` reads the demo's 36 films from TMDB; "Try the demo" answers 503 until its four Next Up films are
stored. A worktree's stack and CI don't need it: `seed_dev_data` stores a bare card for each, with no poster.

The volume is named for the Compose project: `infrastructure_dev-db-data` in the main checkout,
`{COMPOSE_PROJECT_NAME}_dev-db-data` in a linked worktree. A dump restores into the running `dev-db` with
`docker compose $C exec -T dev-db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < {dump}`.

---

## TMDB API Queries (Ad-hoc)

**Use Django shell with TMDBApiClient** - automatic API key injection, error handling, structured responses.

```bash
# Single movie details
docker compose -f infrastructure/docker-compose.yml exec -T backend python manage.py shell <<'EOF'
from apps.core.services.tmdb_api_client import TMDBApiClient

client = TMDBApiClient()
response = client.get_movie_details(550)  # TMDB movie ID

if response.is_success():
    data = response.data
    print(f"Title: {data.get('title')}")
    print(f"Release: {data.get('release_date')}")
    print(f"Adult flag: {data.get('adult')}")
    print(f"Companies: {[c.get('name') for c in data.get('production_companies', [])]}")
else:
    print(f"Error: {response.error_message}")
EOF

# Batch movie details
docker compose -f infrastructure/docker-compose.yml exec -T backend python manage.py shell <<'EOF'
from apps.core.services.tmdb_api_client import TMDBApiClient

client = TMDBApiClient()
movie_ids = [13, 603, 27205]

for movie_id in movie_ids:
    response = client.get_movie_details(movie_id)
    if response.is_success():
        data = response.data
        print(f"{movie_id}: {data.get('title')} ({data.get('release_date', '')[:4]})")
EOF

# Discover movies by production company
docker compose -f infrastructure/docker-compose.yml exec -T backend python manage.py shell <<'EOF'
from apps.core.services.tmdb_api_client import TMDBApiClient

client = TMDBApiClient()
response = client.get("discover/movie", params={"with_companies": 12782})  # Company ID

if response.is_success():
    print(f"Total: {response.data.get('total_results')} movies")
    for m in response.data.get('results', [])[:10]:
        print(f"  {m.get('title')} ({m.get('release_date', '')[:4]})")
EOF
```

**Available TMDBApiClient methods:**

- `get_movie_details(movie_id)` - Movie details including production companies
- `search_movies(query, page=1)` - Search by title
- `discover_movies(**params)` - Discovery endpoint with filters
- `get(endpoint, params)` - Generic GET for any TMDB endpoint

---

## Anti-Patterns

### Path Confusion

❌ Assuming you're at repo root without checking
❌ Using `cd` commands unnecessarily
❌ Forgetting `-f infrastructure/docker-compose.yml` for Docker Compose

✅ Check `pwd` first
✅ Use absolute paths or correct relative paths
✅ Always use `-f` flag with explicit path for Docker Compose

### Docker Assumptions

❌ "Docker isn't running" without verifying
❌ Running backend tests from the host (no database connection)
❌ Assuming containers are up without checking
❌ Using wrong ports (localhost:3000 vs localhost:8000)

✅ Verify: `docker compose -f infrastructure/docker-compose.yml ps` (5 containers on the primary; in a worktree,
5 for its browsable stack, 3 for its test stack, none otherwise)
✅ Backend tests always run in Docker, in this checkout's own stack; frontend tests run on host Node or in Docker
✅ Check container status before operations
✅ Use `https://localhost:8000` for direct API testing (see Network Architecture section)

### Command Construction

❌ Using commands from DEVELOPMENT-RULES without checking paths
❌ Mixing repo-root and subdirectory paths
❌ Assuming tools are in PATH vs. venv

✅ Use commands from QUICK-REFERENCE (paths correct for repo root)
✅ Adjust paths when working from a subdirectory
✅ Use explicit paths for venv tools: `.venv-backend/bin/[tool]`

---

**Version Note**: Commands assume repo root. From a subdirectory (backend/, frontend/), adjust paths by one
level.
