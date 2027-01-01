# CineXplorer Architecture

This document outlines the technical architecture of the CineXplorer application, covering the frontend, backend, and infrastructure.

## 1. Overview

CineXplorer is a modern full-stack web application. The architecture is composed of:

- A **React/TypeScript frontend** responsible for all UI and user interaction.
- A **Django/Python backend** that serves a RESTful API.
- A **PostgreSQL** database for data persistence.
- A **Redis** instance for rate-limit counts, two-minute mark reversal state and small caches, including movie
  suggestions, with a separate database reserved for future background task processing.
- **Docker** for containerizing all services for consistent development and deployment.
- **Caddy** as a reverse proxy to route traffic to the appropriate service.

## 2. Backend

The backend is a REST API built with Django and Django Ninja.

- **Framework**: Django `5.2` with Django Ninja.
- **Language**: Python `3.x`.
- **Database**: PostgreSQL, configured via environment variables.
- **Authentication**: Authentication is handled by `django-ninja-jwt` using JSON Web Tokens.
  A custom `JWTCookieAuthentication` backend is implemented to manage tokens securely in HTTP-only cookies.
- **API Documentation**: Django Ninja automatically generates an OpenAPI 3 schema and Swagger UI.
  The documentation page is served at `/api/docs` in development only; the schema is at `/api/openapi.json` in every
  environment.
- **Code Style**: Linting is enforced using `ruff` (configured via `backend/pyproject.toml`).
- **Type Checking**: Pyright-only approach with django-types for Django ORM support
    - **Pyright**: Primary type checker with Python 3.13 support, configured via `backend/pyrightconfig.json`
    - **django-types 0.22.0**: Pyright-compatible Django stubs (forked from django-stubs specifically for Pyright)
    - **Custom Type Stubs**: Located in `backend/stubs/` - mix of supplements and required stubs
        - `django/contrib/auth/` - **Supplements** django-types with explicit `id` field (eliminates reportAttributeAccessIssue)
        - `allauth/` - **Required** (no official stubs) - django-allauth models (EmailAddress, EmailConfirmation)
        - `ninja_jwt/` - **Required** (incomplete official stubs) - JWT token types with zero Any usage
        - `environ/` - **Required** (no official stubs) - django-environ Env class
        - `ncnn/` - **Required** (no official stubs) - the network calls the `movie` app makes
    - **Stub Maintenance**: Each stub documents version sync with django-types and upgrade procedures.
      The documentation also clarifies supplement vs required status.
    - **Type Safety Goal**: Zero errors with documented acceptable information-level warnings
      (Django ORM limitations)
    - **See**: [Type Safety Strategy](../strategies/project/strategy-type-safety.md) for complete
      Pyright-only approach and patterns
- **Key Libraries**:
    - `django-cors-headers` for managing Cross-Origin Resource Sharing (CORS).
    - `django-debug-toolbar` for debugging during development.
    - `environ` for managing environment variables.
    - `ncnn`, `numpy` and `pillow` for finding the face or figure in a film's still (ADR-064).
- **Directory Structure**: The backend code is organized into discrete Django `apps` within the
  `backend/apps/` directory with clear domain boundaries.
  Note that `accounts` holds persistent user data/models (User, EmailVerificationToken),
  while `authentication` contains stateless auth flows (JWT handling, serializers, views,
  middleware for login/verification):
    - `accounts`: User authentication models (`User`, `EmailVerificationToken`)
    - `authentication`: Authentication processes (JWT, serializers, views, middleware)
        - `authentication/utils.py`: JWT token management, settings retrieval, cookie handling
    - `core`: Core business models (`Movie`) and cross-domain utilities
        - `core/utils/`: Cross-domain utilities layer (DRY refactoring, Phase 2)
            - `http.py`: HTTP request/response helpers (`get_client_info`, `build_error_response`)
            - `validators.py`: Pydantic field validators (`empty_str_to_none`)
            - `schemas.py`: Generic schema definitions (`PaginatedResponse[T]` with Python 3.13 type params)
        - `core/tests/test_helpers.py`: Cross-domain test utilities (`create_user`, `create_user_and_auth_payload`)
    - `demo`: Demo accounts (ADR-080): `POST /api/demo/`, the 36 sample films a demo starts with, and the commands that
      store those films' cards at each deploy (`store_demo_films`) and delete demos each night (`delete_demos`)
    - `movie`: Movie-related functionality and API endpoints
        - `movie/helpers.py`: Movie enrichment helpers for UserMovieData integration
        - `movie/still_aim/`: The detection that finds a still's subject, with its two networks' files. One runs at a
          time in the container, under a file lock
        - `StillAim`: Where each still's subject is, keyed by the still's TMDB path. The film page's read, a save that
          lists a film, `store_demo_films` and the nightly run each detect a missing one; the film page and the user's
          lists carry it as `backdrop_aim`. Records are deleted after four months (ADR-064)
    - `user_movie_data`: Film facts and list join times (`UserMovieData`), viewing/review history
      (`UserMovieEntry`), the private record of changes (`UserMovieChange`), and their authenticated API.
      `UserMovieData` stores Next Up and Favorites membership in `user_next_up` and `user_favorite`, and their
      ranks in `next_up_rank` and `favorite_rank` (ADR-054).
    - **List reads and writes**: Joining or leaving Next Up or Favorites is a record save
      (`PATCH /user-movie-data/{tmdb_id}`). `PUT /user-movie-data/{tmdb_id}/place` moves a film within one list
      and has its own per-account rate limit (120 moves per minute). The Library endpoint filters by `next_up` and
      `favorite` and supports `sort=place` for list order and `sort=queue` for Home's Next Up-first watchlist
      (ADR-054).
    - **Mark reversal**: A one-field record save with `press: true` can reverse the last mark by setting its field
      to the previous value within two minutes. The server checks that the record is still at the mark's saved
      state, restores the affected film state and removes the History changes the mark wrote (ADR-055).

## 3. Frontend

The frontend is a single-page application (SPA) built with React.

- **Framework**: React `19` with Vite for the build tooling.
- **Language**: TypeScript `5.x`.
- **UI Components**: The UI is built using **Chakra UI v3**. This provides a rich set of accessible and composable components.
- **Theme System**: CineXplorer uses a complete theme system combining unified semantic tokens and Chakra UI v3 recipes.
  CineXplorer's own palette, Marquee, is the default beside four adapted design systems (GitHub Primer,
  GitLab Pajamas, IBM Carbon, Material Design 3). The adapter layer (ADR-005) defines 72 unified roles, six
  optional, covering layer elevation, the floating bars' surface, borders, interaction states, status colors and
  button patterns. Recipes codify component patterns (buttons, alerts, badges, forms) with automatic state handling
  and WCAG compliance. All components use semantic tokens exclusively
  (no hardcoded colors). See [Color Token System](../strategies/project/style/strategy-color-tokens.md) and
  [Component Styling Strategy](../strategies/project/style/strategy-component-styling.md) for implementation patterns.
- **Routing**: `react-router-dom v7` is used for all client-side routing. `/watchlist`, `/library` and `/history` are
  separate signed-in pages. `/movie/:id` and `/person/:id` are public. The wide bar links to Explore and adds the three
  personal pages when signed in. Below `lg`, the floating bar links to Home, Explore, Watchlist, Library and History. A
  signed-out visit to a personal page goes through sign-in and returns to that page.
- **State Management**: Global state, such as the user's authentication status, is managed using React's built-in
  Context API (`AuthContext`). Component-level state is managed with standard React hooks (`useState`, `useReducer`).
  Explore's filters share choices and values across a phone sheet, a tablet pop-up and a wide row with a pop-up for
  each filter. The sheet and tablet pop-up share one expandable row per filter. Changes apply immediately, and
  the address holds the applied values. In theaters and Coming soon set their own dates and omit Year. Years and
  ratings also have From and To menus, whose closed controls fill with `field-03`.
- **Data Fetching**: The `axios` service layer supplies TanStack Query reads. `src/lib/queries.ts` owns query keys
  and options; browse grids use its keys and retain their own fetchers. `useUserMovieState` shows the latest
  confirmed record over each movie's payload, with pending record-save fields applied on top. Record saves,
  list moves and entry creates, edits and deletes share the film's queue and retain confirmed records until the
  signed-in user changes. Pending entries add no client-side effects; their returned record supplies the server's
  rules. Successful record saves and entry writes invalidate Library queries, and entry writes also invalidate film
  history and activity queries, without refetching catalog grids. After the last pending move, the ordered list is
  read again, along with Home's watchlist for a Next Up move (ADR-054).
- **Catalogue Filtering**: The filtering system is a hybrid model. While most filters map to TMDB API
  queries, it also applies custom client-side filtering to correct data inconsistencies from the API
  (e.g., movies with incorrect release dates). To prevent empty spaces in the UI from these removals,
  the application dynamically fills gaps using a pre-fetched buffer of results from subsequent pages.
- **Forms**: React Hook Form 7 manages new and rewritten forms with built-in validation. Formik remains in the
  sign-in, registration and password-recovery forms until those forms are rewritten.
- **Testing**: `vitest` is the testing framework, used for unit and component testing.
  `react-testing-library` is used for rendering components in tests.
- **Directory Structure**: The `frontend/src/` directory is organized by feature and function:
    - `pages/`: Top-level components for each route.
    - `components/`: Reusable UI components.
    - `hooks/`: Custom React hooks.
    - `services/`: Modules for interacting with the backend API.
    - `contexts/`: Global state providers.

## 4. Shared Code

To ensure type safety and consistency between the frontend and backend, a `shared/` directory is used.
This directory contains TypeScript files with type definitions (`api-types.ts`) and shared constants
(`error-codes.ts`). These files can be used by both the frontend and, where applicable, the backend,
facilitating smoother integration.

## 5. Infrastructure

The entire application is designed to be run and deployed using containers.

- **Containerization**: Docker and Docker Compose are used to define and run the multi-container application
  (`backend`, `frontend`, `postgres`, `redis`, `caddy`). Separate `docker-compose.*.yml` files exist for
  different environments (dev, CI, prod).
- **Cache & Task Queue**: **Redis 7.4** serves dual purposes using separate databases:
    - **DB 0**: Django cache database for rate-limit counts, verification-resend state, cached movie suggestions,
      a copy of the movie blacklist, the IDs of films already shown in a catalog list, and the state before the last
      mark, kept for two minutes in one entry per film record (ADR-055).
    - **DB 1**: Future Celery broker for background task processing (Backend Modernization PRD - planned)
- **Web Server / Reverse Proxy**: **Caddy** is used as the reverse proxy. It handles routing requests to the
  appropriate service (e.g., `/api/*` to the backend, all other requests to the frontend) and provides
  automatic HTTPS for secure connections.
- **CI/CD**: Continuous integration is set up using **GitHub Actions**. The workflow, defined in
  `.github/workflows/ci.yml`, runs linters and tests on every push and pull request to ensure code quality.
- The **development environment** runs on Linux with a Docker-compatible runtime such as Docker Engine
  or rootless Podman.
  Both development images run as non-root users. Set `USER_UID` and `USER_GID` in `infrastructure/.env` to the
  checkout owner's IDs (each defaults to 1000) so bind-mounted files stay writable. On rootless podman, also set
  `USERNS_MODE=keep-id` there: the backend and frontend containers then keep the host user's ID and can read the
  owner-only dev key and environment files. Docker leaves it unset. The frontend reuses the Node
  image's `node` account and gives a fresh `frontend-node-modules` volume that user's ownership. Existing volumes
  retain their ownership and need separate migration before adopting a changed user. Create `frontend/logs` on the
  host before starting Compose; the worktree browser helper and CI do this automatically.
  A host Python virtual environment (`.venv-backend/`) provides faster linting/type checking alternatives to Docker commands.

## 6. Service Layer Architecture

The backend uses a layered architecture with class-based services for all business logic:

- **Principle**: Business logic belongs in the service layer, NOT in API endpoints
- **Pattern**: Dependency injection via constructor - enables testability and service composition
- **Data access**: Services use the Django ORM, with shared filters on custom QuerySets
- **Service composition**: Services can call another service using their injected external client
- **Factory functions**: Convenient production instantiation while preserving test injection

**Key services** (see `strategy-service-layer.md` for complete inventory):

- `MovieService` - TMDB integration (discovery, search, details)
- `PeopleService` - People search, and a person's details with the films their acting and main crew credits bring in
  (`strategy-data-quality.md`, "A Person's Credits")
- `UserMovieDataService` - Partial movie-state saves and database-served Library pages
- `UserMovieEntryService` - Private viewing and review history, with writes serialized on the film record
- `AuthenticationService` - Security-critical auth operations
- `MovieEnrichmentService` - Enriches movie lists with user-specific data

**For complete patterns, decision guides, and implementation details**, see:
[Service Layer Strategy](../strategies/project/strategy-service-layer.md)

## 7. Testing Infrastructure

The project checks backend behavior, frontend components, and complete browser journeys:

### Backend Testing

- **Framework**: pytest with pytest-django plugin (migration complete 2025-10-13, 103/103 tests)
- **Execution**: Must run via Docker (requires PostgreSQL + Redis)
- **Performance**: Supports `--reuse-db` flag and parallel execution (`-n auto`)
- **Structure**: Tests located in `backend/apps/{app}/tests/`
- **Command**: `docker compose -f infrastructure/docker-compose.yml exec backend pytest apps/`

### Frontend Testing

- **Framework**: Vitest with React Testing Library
- **Environment**: JSDOM with browser API mocking
- **Structure**: Co-located tests in `__tests__/` directories
- **Command**: `npm test` in `frontend/` on host Node, or
  `docker compose -f infrastructure/docker-compose.yml exec frontend npm test` in the primary's frontend container

### End-to-End Testing

- **Framework**: Playwright in Chromium, with axe scans on every distinct page each journey spec reaches; no retries
- **Structure**: `frontend/e2e/`, configured by `frontend/playwright.config.ts`
- **Coverage**: Journeys cover sign-up to the verification notice, sign-in/sign-out, browse pagination,
  Search's first row kept drawn while any of it shows under a long query at 320px (local only),
  filtered movie detail, Back to Results scroll restoration after reloading detail, and the phone shell's top and
  bottom bars, plus `library.spec.ts` for the signed-in Watchlist, Library and History. `background.spec.ts`
  checks the page background in the first frame before React loads, the
  CSS fallback with JavaScript disabled, and mode and palette changes, scanning the pages it renders.
  `list-order.spec.ts` covers adding and ordering films in Next Up and Favorites, reversing a mark, and the saved
  order after reload, Next Up's order on Home (ADR-056) and a focused poster's whole focus ring in the row. The spec
  also runs once each in WebKit and Firefox before
  merge. `tracking-journey.spec.ts` checks logged viewings and focus return with mouse/keyboard at 1280px and touch
  at 390px, opening the film controls sheet to mark and recheck Watchlist on touch.
  `rating-selection.spec.ts` checks half- and whole-star selection, clearing and persistence: touch at 390px in the
  sheet and at 1280px in the panel clears by a second tap, the stars cleared while the save is held, and checks
  cancelled touch and Undo, and a mouse at 1280, 360 and 800px reaches "Clear rating" by Tab before any hover. There
  the focused star draws the ring token's 2px ring 2px clear, and Enter on Clear passes focus to the first star and
  then on with the controls across a breakpoint, settling below the bar. Under a long title, an 800×300 menu opened
  from the keyboard shows the focused Watched and its ring inside it, and Review or log closed by Escape after
  narrowing from 1280px to 390px returns focus to the controls button below the bar.
  At 800px a notice from a menu open low follows just above the menu and its button as the page scrolls. From a
  menu open high it rests 12px above the open bottom bar, with Undo in reach. At 800×460, 844×390 (also under a
  long title) and 800×300, ten readings during scroll check that a notice gives up its gap before covering either
  bar at its open position, covers one bar before both, and covers the menu's opener before its controls. At
  390×205 under a long title, the modal sheet gives bar overlap no penalty and its stars take a press
  while a notice shows at the window's top.
  `card-layout.spec.ts` checks the poster and
  single metadata line at 194px and 138px, hover and reduced-motion feedback, pointer targets, the poster, place badge
  and list action clear of the header as Tab reaches them on a card it half covers, the place badge's focus halo and a
  press on one badge that ends another's edit; `card-touch.spec.ts`
  checks touch targets, focus and selection when a tap opens the Next Up place field, a part-shown card brought whole
  as its field opens, that field kept in the row when the tap ends another film's edit, long
  placeholder titles clear of the touch cards' corner controls, and the open touch menu's accessibility and fit in a
  320px window; `card-placeholder.spec.ts` checks long titles whole on a 138px placeholder at the usual and twice the
  usual default text size. `card-title.spec.ts` checks
  tooltip timing, wrapping and dismissal, including keyboard focus through scrolling, keyboard focus keeping a title the
  pointer leaves or a scroll brings posters or controls under a resting pointer, one resting since the page loaded
  included, a title open under the pointer kept as Tab scrolls its poster into view, one Escape cancelling a Next Up
  place while a title or a control's name shows, pointer travel into the tooltip, a pointer resting beside the poster
  and a long title kept whole in a window too short for it above or below its poster, which Escape closes under a
  resting pointer, a press there then opening the film. `card-sizes.spec.ts`
  checks phone and desktop columns and Explore's virtual row geometry after a resize. `home-watchlist.spec.ts` checks
  the selected still by viewport and pixel density, a focused poster's whole focus ring in Home's row, Log's focus
  returned in view, and focus Home moves, keeps or returns clear of the header after a lost lead, a failed read, a
  late reorder and a first film gaining its still, Home's greeting or hidden heading shown as it takes keyboard focus,
  and the narrow row staying on its last page after scrolling to the end and resizing. At 1280px, it checks that
  arrows appear on edges with more films, page by whole cards, and pass keyboard focus to the list with its full
  ring when Next reaches the end.
  `home-watchlist-panel.spec.ts` checks responsive panel sizing, including after a resize across 1024px, whole genres
  and long titles.
  `still-placement.spec.ts` finds a mark painted at a still's aim, and checks that the film page and Home's large card
  each show it where the aim should land, before and after a resize.
  Navigation/catalogue scenarios use 1280×800;
  six specs start at 360×800, signed out and signed in. `phone-bottom-bar.spec.ts` covers the bottom links and current
  mark, sign-in return and Home opening at its top; `phone-top-bar.spec.ts` search, the account menu, and Log and its
  focus return; `phone-width.spec.ts` content and footer clearance; `phone-notices.spec.ts` notices and back to top;
  `phone-fold.spec.ts` folding and focus transfer, in landscape and on tablets too; and `phone-fold-holds.spec.ts` what
  keeps the bars open. All but the last check enlarged text too.
  `text-size.spec.ts`, `press-areas.spec.ts`, `phone-dialogs.spec.ts` and `notice-fit.spec.ts` check browser text sizes,
  touch hit areas, small dialog layout and notice fit locally in Chromium. `notice-keyboard.spec.ts` checks focus
  travel and Undo in Arrange and the film pop-up in Chromium, WebKit and Firefox.
  `filter-sheet.spec.ts`, `filter-popup.spec.ts` and `filter-row.spec.ts` check Explore's filters in a phone's sheet, a
  tablet's pop-up and a wide window's row: their fit at four text sizes in Chromium, and their keys, focus, presses and
  changes of form in Chromium, WebKit and Firefox.
  `footer.spec.ts` checks the footer's rows and fit at each text size, its edges and height at the usual one, and that
  Back to top and notices stay off it, locally in Chromium.
  `page-opening.spec.ts` checks how pages wait, open and return with their replies held back, locally in Chromium, WebKit
  and Firefox. `film-early.spec.ts` checks when a pointer resting on a poster asks for its film, locally in the same
  three.
  `legal-pages.spec.ts` checks the public legal pages
  from Home, including the privacy policy at 360×800 and its in-page and direct section links.
  `search-suggestions.spec.ts` finds and opens a film from the bar's suggestions, signed out, by keyboard at desktop
  width and by touch at 360×800, with the list's placement, caret, focus and scrolling checked at desktop width.
  `page-width.spec.ts` checks that pages fit beside the scrollbar and share an edge, and that the film cast row
  overflows horizontally without a scrollbar at 1280px. `axe-motion.spec.ts` checks that an audit interrupted by
  finite motion is run again.
  `movie-detail.spec.ts` opens a film from filtered Browse and uses Back to Results to return to the same filters.
  Its local cases use the full detail fixture the catalogue serves for each film ID under its own title.
  `serveFilmImages` provides stand-in stills, posters and credit photos and can hold or fail the still.
  At 1280px the desktop case checks the reserved still area and full-width edges, poster alignment and overlap,
  the panel under the poster, the credit line between the title and the year, and the facts to the right of the
  overview. It checks whole credit names as links, the longest crew name in full, each person in the cast and crew rows
  as one Tab stop with a whole focus ring, the panel's three equal-width mark buttons with circles over labels, and
  Review or log's mouse height.
  It scans both color modes with axe and checks the band's growth at 1600px and 2560px. With a failed still, the page
  starts with the back link.
  At 390px and 3× scale it checks the cropped `w1280` still, the overlaid back link and poster overlap, wrapping
  genres, and the credit line under the title. It checks Read more and Show less, touch targets, cast snapping,
  three whole cast entries and part of a fourth, and the longest crew name in full. The controls button fits under
  the overview on the first screen. Its sheet rests on the window's foot at full width, with four mark controls,
  touch-sized stars below and initial focus on Watched.
  Widening to 800px closes the sheet, restores button focus, and leaves the page exposed and scrollable. At 800px
  the spec checks the 260px band, facts under the poster, the credits band with a writer counted and named again at
  1280px, the back link's arrow alone, the button under the overview, the open menu under its button, 360px wide and
  inside the window, with its four mark controls, and people-row arrow sizes. It scans the phone page, open sheet and tablet
  page with axe. Separate credit cases check a long director name at 1024px and 1280px, a writer counted at 800px and
  named again at 1280px, and merged credits that wrap at 800px when the label or count cannot fit. A 1280px touch case
  checks control and arrow sizes, and a 390px case checks that a long unbroken tagline leaves the page no wider than its
  body and that blank texts leave no row. At 1280px a different film opens at the top and resets the people rows, while
  choosing the same film again preserves the page position.
  The focused back link's ring rests on a halo of the page's colour at 1280px and 390px, in both colour modes at
  1280px, standing out from it at 3:1. The poster loads `w342` at 1.5× scale and `w500` at 2×. Narrowing the window
  from 1280px to 390px leaves the focused controls button in view, and focus moved by widening a scrolled page, or by
  Escape from a menu scrolled under the bar, rests below the bar, its ring whole. Focus on More on TMDB settles below
  the bar as a 390×844 window turns to 844×390, and Show less and its ring stay in view after Tab and Enter on Read
  more at 390×720. A people row's arrow that goes out of reach, at the row's end or on narrowing from 1280px, hands
  focus to the first person wholly in view without moving the row. A mouse press on someone at a row's edge leaves the row
  still, and a quick second click where an arrow has just gone does nothing. At 1280px the full
  film's directors and its writers are too long for one line together, and an overlong pair of each shows its first
  name and +1.
  `person-page.spec.ts` goes from Explore to a film, by a name in each place on it to that person's page, and on to
  another film, by mouse and keyboard at 1280px and touch at 390px. It checks the page's order, sizes and fit at 1280px,
  800px, 390px and 360px for a person with everything and one with a single film, scans both color modes at 1280px and
  390px, opens the four-line biography, and scrolls and filters a grid of 200 films that never holds 40 cards. In "Known
  for" it checks Tab, presses, a second click on an arrow and a narrowing window. `back-steps.spec.ts` walks from
  filtered Explore through a film, a person, a second film and a second person, then checks that each "Back" lands on
  the link pressed, within 2px of its old height and focused, below a long biography too, and that the last returns to
  Explore as it was. It covers a film in "Known for", an opened biography and a filtered grid, and a refresh, a new tab,
  the browser's own Back, a turned phone, a link gone at a narrower width, Shift+Tab up the page and a long label. It
  also runs once each in WebKit and Firefox before merge.
  At 360px, `phone-width.spec.ts` checks that the page fits its body and the button and sheet controls fit the
  viewport. It scans the page and open sheet, using the full fixture locally and the first Browse film on staging.
  A separate local phone case checks for three whole cast entries and part of a fourth.
- **Targets**: `local` uses real authentication with synthetic catalogue fixtures and discarded mail in a throwaway
  or browsable stack; `staging` uses live data and a verified test account, skips sign-up and the saved-film journey,
  disables traces/screenshots, and uploads no artifacts. List ordering, tracking, rating, the seven
  card and watchlist specs above and the Search grid check
  also skip staging, as do `person-page.spec.ts`, `back-steps.spec.ts`, the film artwork and scroll navigation cases in
  `movie-detail.spec.ts` and all of `still-placement.spec.ts`. The phone shell's six specs run three checks there: the
  film page at 360px and the two tagged `@staging`. Explore's filter sheet and pop-up specs skip it too, as do the
  wide row's sized cases and its count. The cast scrollbar case is the only case in
  `page-width.spec.ts` that skips staging. The reload scenario supplies its own catalogue fixtures in both targets;
  `background.spec.ts` supplies Home's three reads in both targets so its console checks never depend on live TMDB
- **Command**: `node scripts/stack-check.mjs e2e` from the checkout's root builds a throwaway stack, runs the specs and
  removes the stack. To iterate on one spec, start the worktree's browsable stack (`node scripts/worktree.mjs browse`)
  and run `E2E_BASE_URL=https://localhost:{SITE_PORT} npm run test:e2e -- e2e/browse.spec.ts` from `frontend/`
- **CI**: Required on pull requests through `ci-ok`; the staging target runs after deployment

**For testing methodology, quality gates, and test-first protocols**, see:

- [DEVELOPMENT-RULES.md](DEVELOPMENT-RULES.md) - Test-first protocol, quality gates, command patterns
- [Testing Methodology Strategy](../strategies/project/strategy-testing-methodology.md) - Complete testing
  philosophy and patterns
