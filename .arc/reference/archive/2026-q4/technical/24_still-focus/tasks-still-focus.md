# Task List: Still Focus

**PRD:** `prd-still-focus.md`
**Created:** 2026-12-21
**Branch:** `technical/still-focus`
**Base Branch:** `main`
**Status:** Complete
**Completed:** 2026-12-22

## Overview

**Purpose:** Find the face or figure in each film's still on the server, store where it is, and have the film page's
band and Home's large card place the still by it.

## Scope

### Will Do

- Add the detection packages and the four network files to the backend, with our own decoding and the rule that picks
  one aim per still
- Store one aim per still, download each still within strict limits, and detect one at a time in the container
- Detect on a film page's first view, on a save that puts a film on the watchlist or in Next Up, and in the nightly run,
  which also deletes records four months old
- Limit film page reads to 60 a minute, and add them to the privacy policy's request counts
- Place the band's and the large card's still by the aim, in CSS alone
- Write ADR-064, update the documents, and measure memory and time on staging before the merge

### Won't Do

- Change Home's hero, its hand-set points, or either frame's layout
- Add a way to correct a still by hand, a detector version, or detection in the browser
- Test or compare the detector's results on TMDB's stills
- See the PRD's Non-Goals for the full list

---

## Tasks

### **Phase 1:** The server finds a still's subject

_Mode:_ `layer` — closes on the packages, the networks, the decoding and the rule settled, before anything calls them.

_Exit criterion:_ on the backend's own image, the committed networks find the face's eye point and the person's box in a
public-domain photograph, and the production image measures under CI's new limit.

- [x] **1.1 The packages install on the current image, typed and under the size limit — D2**

    **Goal:** `ncnn`, `numpy` and `pillow` load on both of the backend's images from hashed locks, Pyright checks the
    calls into `ncnn`, and CI's size check passes with room for package updates.

    - [x] **1.1.a Pin the packages**
        - `ncnn == 1.0.20261020`, `numpy >= 2.5.5, < 2.6` and `pillow >= 13.0.0, < 14.0` in
          `backend/requirements/req.in`. The locks gain only those, `tqdm`, `portalocker` and `colorama`, which `tqdm`
          asks for on Windows alone; `pip-audit` finds nothing in them
        - All three import in the `dev` and `production` images and in `.venv-backend`, which every checkout shares

    - [x] **1.1.b Type the `ncnn` calls in `backend/stubs/ncnn/__init__.pyi`**
        - Only what 1.4 calls. The four calls that report failure by status are typed to return it. `PixelType` and
          `BorderType` are plain enums, since the library's are not integers

    - [x] **1.1.c Raise CI's limit in `.github/workflows/ci.yml`, "Check backend image size", to 350,000,000 bytes**
        - The `production` image measures 308,020,869 bytes with that step's own command, before the network files

- [x] **1.2 The network files are committed with their sources and licences — D2**

    **Goal:** Anyone can tell where each network file came from and under what licence, check that it is unaltered, and
    repeat YuNet's conversion.

    - [x] **1.2.a Commit the four files in `backend/apps/movie/still_aim/networks/`**
        - NanoDet's two files are byte for byte those in its v0.4.0 archive, downloaded again to check, and v0.3.0's
          archive is the same file
        - YuNet's conversion, repeated from the model zoo's ONNX file, gave the kept files exactly. The committed
          `.param` differs from `pnnx`'s only in its 12 reshapes
        - `.gitattributes` keeps `.param` files on LF endings and `.bin` files untouched, so the hashes hold

    - [x] **1.2.b Add the licences and a `README.md` beside them**
        - `LICENSE-yunet` and `LICENSE-nanodet`, as their repositories publish them today, and the README with every
          source, hash and conversion step

- [x] **1.3 The networks' raw output becomes boxes, and the rule picks the aim — D3, D4**

    **Goal:** Every number in D3's decoding and in D4 is held by a test on plain arrays, so both can be checked without
    a network or an image. 1.4 tests how the image is prepared.

    - [x] **1.3.a Write the decoding's tests in `backend/apps/movie/tests/unit/still_aim/test_decoding.py`**
        - Each number and order in D3's decoding, on arrays shaped like the networks' output: cells, scores, floors, the
          softmax, merging, mapping, clipping, and outputs of the wrong size
        - Each was also seen failing with its number or step changed in the finished code, since a missing module
          proves little

    - [x] **1.3.b Write the rule's tests in `backend/apps/movie/tests/unit/still_aim/test_rule.py`**
        - D4's order, sizes and shape check, each floor at its edge and just under it, checked the same way

    - [x] **1.3.c Implement `still_aim/decoding.py` and `still_aim/rule.py`**
        - Numpy in, frozen dataclasses out, with no `ncnn`, Django or file access. The rule returns an `Aim` in
          fractions of the still, or `None`
        - `Placement` holds where a still lies in a network's input, with the padding, and maps points back to the
          still. It maps each axis by its own scale, so a resize that rounds a side is undone exactly, where the
          reference used one scale for both

- [x] **1.4 The detector finds a real face and a real person — D3, D10**

    **Goal:** The committed networks, run by our code on the backend's image, put the eye point and the person's box
    where a photograph shows them.

    - [x] **1.4.a Choose and commit the photograph in `backend/apps/movie/tests/images/`**
        - `standing_pilot.jpg`, NASA's GRC-2025-C-02689 cropped to 16:9 at 640×360, with its source and public-domain
          basis in the `README.md` beside it. The Owner approved it (2026-12-21)
        - The eye point and box were measured by hand on NASA's image before the detector ran on it, then mapped through
          the crop, which was chosen for a figure large enough for the person network. The detector lands within 2px of
          the eye point and 4px of the box
        - Four framings failed first, and the reference decoder gave the same boxes on the one compared: NanoDet-m can't
          box a figure over 448px in its 640px input, and scores small ones poorly. A 16:9 still gives an input 360px
          tall, under that limit

    - [x] **1.4.b Write tests in `backend/apps/movie/tests/integration/test_still_detector.py`**
        - As planned, with the enlarged still a strip of the photograph, so four at once take less memory. Added: every
          network file missing or cut off, and a detection's memory given back
        - Each was also seen failing against a wrong version of the code it holds

    - [x] **1.4.c Implement `still_aim/detector.py`**
        - `find_subject` returns a `Subject`: the aim or `None`, and the aspect ratio
        - Each run has its own memory pools, emptied after it. With `ncnn`'s own, a process kept up to 280 MB after a
          detection, where D6 counts about 40. It now returns to about 50 MB and peaks at 188 MB on the largest input,
          for the same aims and about 17 ms more a still on a desktop CPU

    - [x] **1.4.d Check that the test container holds four detections at once, and the image's final size**
        - Every detector test on all four workers together peaks at 683 to 713 MB of the container's 1,024 MB, its
          development server included
        - The `production` image measures 310,770,994 bytes with CI's command

### **Phase 2:** A film page's still is aimed on its first view

_Mode:_ `slice` — closes, with Phase 3, on a still detected by the server and placed by its aim in both frames.

- [x] **2.1 Each still has at most one record, holding a whole aim or none — D1**

    **Goal:** The database itself refuses a record that no frame could use, and the table can be added and dropped
    without touching stored films.

    - [x] **2.1.a Write tests in `backend/apps/movie/tests/integration/test_still_aim_model.py`**
        - Each refused record is matched to the constraint that refuses it; aims at 0 and at 1 and empty ones are stored;
          the migration applies beside a stored film and reverses, dropping the table

    - [x] **2.1.b Add `StillAim` to `backend/apps/movie/models.py` with migration `0002_still_aim`**
        - Four named check constraints: a whole aim, each fraction's range and a positive aspect ratio. The unique
          `backdrop_path` refuses a second record. It is not registered in the admin

- [x] **2.2 The server downloads a still within fixed limits — D5**

    **Goal:** A slow, redirecting or oversized answer from the image host costs a request at most 3 seconds and 2 MB,
    and never reaches the decoder.

    - [x] **2.2.a Write tests in `backend/apps/movie/tests/integration/test_tmdb_image_client.py`**
        - The real client against a scripted local server, `backend/apps/movie/tests/image_server.py`, which 2.3's tests
          also use. Beyond the planned cases: header bytes trickled one at a time, a TLS handshake that never answers, a
          body of exactly 2 MB in each framing, and a compressed body, which is refused rather than decoded
        - Each group was seen failing against a plain `requests` client first

    - [x] **2.2.b Implement `backend/apps/movie/services/tmdb_image_client.py`**
        - Built on `http.client`, since `requests` bounds each read, not their sum. One deadline covers the name lookup,
          each address tried, TLS, the request, the headers and the body
        - Each refusal is a `StillDownloadError` whose type names the limit and which carries no message
        - Only JPEG, PNG and WebP are opened: some of Pillow's other formats decode pixels on opening
        - From the `production` image, the host's certificate verifies and a path that doesn't exist answers 404

- [x] **2.3 A still with no record is detected once, one at a time in the container — D1, D6, D7**

    **Goal:** Any caller can ask for a still's record and get it, or nothing, within a bounded wait, with no second
    detection of the same still, no two detections at once, and no failure passed on.

    - [x] **2.3.a Keep the test suite off the network and each test worker on its own lock**
        - In `backend/apps/conftest.py`: `image_host` points `TMDBImageClient.base_url` to a closed local port for every
          test and hands over the real address, and `worker_temporary_folder` gives each worker its own `TMPDIR`
        - `StillStub` in `backend/apps/movie/tests/still_stub.py`, with the photograph and its eye point, which the
          detector's tests now share. An unexpected path fails the test with an error that isn't an `Exception`, which
          the service would otherwise take for a failed download

    - [x] **2.3.b Write tests in `backend/apps/movie/tests/integration/test_still_aim_service.py`**
        - As planned. The failed `ncnn` status comes with a whole output, since an empty one would fail in the decoding
          even with the status unchecked
        - Each safeguard was also seen failing with its line changed: the lock, the second look under it, decoding inside
          it, the path's length, the wait and what is logged

    - [x] **2.3.c Implement `still_aim/lock.py` and `services/still_aim_service.py`**
        - `StillAimService(image_client=None).aim_for(backdrop_path, tmdb_id)` never raises. A wait that runs out is a
          `DetectionLockTimeoutError`, logged like any other failure
        - The success line gives the film's ID, the process's ID and the download's, the wait's and the detection's
          times. The last includes storing the record and, on a process's first detection, loading the networks

- [x] **2.4 The film page's read answers with the still's aim — D7, D8**

    **Goal:** Anyone opening any film, saved or not, gets its still's aim with the page's data on the first view, and no
    fault in finding the aim costs them the page.

    - [x] **2.4.a Write tests in `backend/apps/movie/tests/integration/api/test_movie_detail_aim.py`**
        - As planned, through the route with the photograph served. The null cases, which the field's default passes,
          were seen failing against a builder that fills them

    - [x] **2.4.b Implement**
        - `backdrop_aim` on `MovieListItemSchema`, made from a record by `StillAimSchema.from_record`.
          `MovieService` takes a `StillAimService` and asks for the aim last
        - `test_watchlist_endpoint.py`'s whole-film comparison gains the null field

    - [x] **2.4.c Regenerate `frontend/openapi.json` and `frontend/src/types/api.ts`**

- [x] **2.5 The film page's read is limited, and the privacy policy says so — D7, D11**

    **Goal:** A visitor's 61st film page read in a minute is refused before it costs a TMDB request, a download or a
    detection, no other read is affected, and the policy names every request the site counts.

    - [x] **2.5.a Write tests**
        - As planned, in `test_catalog_limits.py`, `queryClient.test.ts`, `MovieDetail.test.tsx` and
          `PrivacyPolicy.test.tsx`. The film page joins the catalog reads' own cases, with one more for the refused
          read's costs
        - The two 429 cases were seen failing with 429 retried and with 429 read as "Movie Not Found"

    - [x] **2.5.b Implement**
        - `get_movie_detail` takes its user from `_get_throttled_catalog_user` with its own
          `MovieReadThrottle("movie-detail")`
        - The policy's "Abuse limits" item names film pages. Its effective date is set to the day of the merge, at 4.2.d

- [x] **2.6 The band places its still by the aim — D9**

    **Goal:** A film page's still stands with its subject a third of the way down the band wherever the band leaves
    room, before the image has loaded and with no script measuring it.

    - [x] **2.6.a Write tests in `HeroArtwork.test.tsx` and `FilmDetail.images.test.tsx`**
        - As planned, in frames of set sizes against offsets worked out in the test. The contained still with an aim was
          seen failing against a version that ignores containment

    - [x] **2.6.b Implement**
        - `HeroArtwork` takes `aim`. With one, and not contained, its picture box is a size container and the image's
          `object-position` is D9's clamped offsets in `cqw` and `cqh`. Otherwise nothing it renders changes
        - `FilmDetail` passes the film's `backdrop_aim` through `FilmDetailStill`

    - [x] **2.6.c Run `e2e/movie-detail.spec.ts`, whose band has no aim and must not change**
        - All 22 pass, unedited

- [x] **2.7 The production container holds a detection within its memory limit — D6**

    **Goal:** A design that can't fit 640 MB is found here, where D7 or the limit can still be reopened cheaply, rather
    than on staging.

    - [x] **2.7.a Write the measuring script, kept in this work's own folder and not committed**
        - As planned, and it runs the framework's checks first, as every management command does, since they load the
          site's routes. Its sampler reads about once a millisecond and caught 64 MB held for 20 ms

    - [x] **2.7.b Measure the `production` image with `--memory 640m` and no swap beyond it, beside throwaway Postgres
      and Redis containers**
        - The highest use, over two runs of 20 detections, is 423 MB of the 624 MB allowed, with no out-of-memory kill:
          423 MB at 1280×960 and 389 MB at 1280×1280
        - Each web worker holds about 97 MB of its own after a detection, and the detecting process peaks at 262 MB. A
          detection takes about 80 ms on this desktop CPU

### **Phase 3:** Home's large card is aimed

_Exit criterion:_ in Chromium, the placement spec shows the band and the large card placing an off-centre aim where D9
puts it, before and after a resize, and the backend's tests show every way a film is listed leaving its still a record.

- [x] **3.1 A list read carries the stored aims in the same two queries — D8**

    **Goal:** Home's watchlist brings its first film's aim with it, and a Library page costs what it costs today.

    - [x] **3.1.a Write tests**
        - As planned, in `test_library_service.py`, `test_watchlist_endpoint.py` and `test_response_factories.py`. The
          null cases were seen failing against builders that fill them

    - [x] **3.1.b Implement**
        - Beside `StillAimService`: `stored_stills` matches an outer query's rows to their stills' records by path, for
          3.4 too, and `stored_aim` turns the match into one annotation, which `get_library` adds to its own query

- [x] **3.2 The large card places its still by the aim — D9**

    **Goal:** Home's first watchlist film shows its subject above the panel wherever the card leaves room.

    - `LargeFilmCard` passes the film's `backdrop_aim` to `HeroArtwork`, with tests in `LargeFilmCard.test.tsx` as in 2.6
    - `e2e/home-watchlist.spec.ts` and `e2e/home-watchlist-panel.spec.ts`, whose films have no aim, pass unedited (29)

- [x] **3.3 A save that lists a film finds its still's subject — D7**

    **Goal:** A film just put on the watchlist or in Next Up has its aim ready for Home's next fresh read, however it
    got there, and the save itself can't fail or change because of it.

    - [x] **3.3.a Write tests in `backend/apps/user_movie_data/tests/integration/test_save_aims.py`**
        - As planned, through the API. In the 119-second case the download itself takes the clock past two minutes. Each
          rule was also seen failing with its line changed, a detection inside the transaction included

    - [x] **3.3.b Implement in `UserMovieDataService.save`**
        - The service takes a `StillAimService`, and asks for the aim after its transaction, when the film is on a list
          it wasn't on before. `move` and `delete` are untouched

- [x] **3.4 The nightly run deletes old records and fills in missing ones — D1, D7**

    **Goal:** No record outlives four months, every listed film's still gets a record as time allows, and the card
    refresh and its stale report work as they do today.

    - [x] **3.4.a Write tests in `backend/apps/movie/tests/integration/test_refresh_movie_cards.py`**
        - As planned. Each rule was also seen failing with its line changed

    - [x] **3.4.b Implement in `refresh_movie_cards.py`**
        - Four steps in D7's order. The missing stills are the listed films' paths that `stored_stills` finds no record
          for, each once, by its first film in TMDB ID order
        - The run prints "Listed stills without a record:" with the count or "unavailable"

- [x] **3.5 A browser shows both frames placing an off-centre aim — D9, D10**

    **Goal:** The painted still, not only its computed style, is where D9 puts it at each width.

    - `frontend/e2e/still-placement.spec.ts`, on the `local` target only: the band at 390px, 800px, 1280px and 1920px,
      and the large card at 390px, where it crops the sides, and 1280px. The errand it waited for merged as #353, and
      `main` was merged in first
    - The stand-in still carries a magenta mark at the aim, 45% across and 36% down. The spec finds the mark's middle in
      a screenshot, within a pixel of the place it works out from D9's arithmetic, before and after a resize. The card's
      first resize also changes the axis it crops
    - With the aim disconnected in `FilmDetailStill` and `LargeFilmCard`, all six cases fail, 7 to 62 pixels off
    - TECHNICAL-OVERVIEW, QUICK-REFERENCE and the testing strategy describe the spec (moved here from 3.6.b, since the
      spec comes after the other documents)

- [x] **3.6 ADR-064 records the decision, and the documents describe what was built — D2, D11**

    **Goal:** Someone new can learn from the repository why the server looks for faces, on what reading of TMDB's terms,
    and what the nightly run now reports.

    - [x] **3.6.a Write ADR-064, "Aim film stills at the faces in them, found on the server", reading `Proposed`**
        - It records D1 to D10 as the PRD's § 5 disposes them, quotes TMDB's three clauses with the reading, and gives
          the network files' licence reading. ADR-060's and ADR-062's Status lines changed when it was accepted, at 4.1

    - [x] **3.6.b Update the documents**
        - TECHNICAL-OVERVIEW, the type safety strategy's stubs, the service-layer strategy, and the deploy README's
          nightly jobs and restore steps. The accounts of the placement spec moved to 3.5, which writes it
        - The privacy policy and the terms, read again whole against what was built, still hold beyond 2.5's change

- [x] **3.7 Check that both frames are aimed, end to end — D7, D8, D9**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `still-placement`, `movie-detail`, `home-watchlist`, `home-watchlist-panel` and `legal-pages` in one
      `stack-check e2e` run: 79 passed
    - `stack-check backend apps/core apps/movie apps/user_movie_data`: 1,962 passed
    - Both ran on 3.5's commit, after `main` was merged in. The whole frontend suite passed on that merge (4,927)

### **Phase 4:** Verification

- [x] **4.1 Verify the work** (load `archive-completed.md` § 1: criteria validation and verification review, for
  criteria 1 to 11 and 18)
    - Criteria 12 and 13 stay open for 4.2, and 14 to 17 for 4.3, as the PRD groups them; none of them stops this task
    - From here the closing workflow goes on at `archive-completed.md` § 1b. 4.2 runs inside it before § 8's merge, and
      4.3 at § 9
    - ADR-064 is set to `Accepted`, and ADR-060's and ADR-062's Status lines changed, before criterion 11 is checked
    - CI's package audit exempts CVE-2026-137940, published during this task: no Pillow release fixes it, and it needs
      `ImageMath`, which the backend never uses (the Owner, 2026-12-22)
    - An independent review of the criteria and the code found nothing major. Two of its three minor findings are fixed:
      the slow-download test now fails without the shared deadline, and the nightly run prints its card totals after the
      stills' log lines, so that a failed run's last 20 lines keep them. The third is won't fix: a waiting detection can
      take the lock up to a retry, about 10 ms, past its second
    - The full local run passed: 266 browser tests before those fixes, and after them and a merge of `main` the backend's
      2,316 tests and the frontend's 4,927

- [x] **4.2 Prove criteria 12 and 13 on staging** (before the merge)

    **Goal:** The server that will run it is shown to have the memory and the time for a detection, on the code that
    will merge.

    - [x] **4.2.a Publish and deploy the branch**
        - CI run 51090680821 published `940eafe1`, and `cinexplorer-deploy` put it on staging. Before it staging ran
          `3e328dde`, the commit 4.2.d returns to

    - [x] **4.2.b Measure the memory (criterion 12)**
        - The highest use over two runs of 20 detections is 433 MB of the 624 MB allowed, with no swap used, no kill and
          both workers running throughout

    - [x] **4.2.c Time a first view (criterion 13)**
        - Eight first views, one at a time, took 0.79 to 1.08 seconds, and a second view of each 0.24 to 0.42. Of the
          first, the download took 86 to 139 ms and the detection 345 to 477 ms
        - Six opened at once took 1.3 to 2.2 seconds. Three of them were aimed, and three ran out of their second's wait
          for the lock and kept the standard crop until a later view, as designed

    - [x] **4.2.d Release staging, and date the policy**
        - The policy is dated 2026-12-22, the day #361 merged as `ebbb0479`. `main`'s own deploy then replaced the
          branch's, and its staging smoke test passed (run 51124756999)
        - That run's first attempt failed before the deploy, when a click on "Sign out" had no effect in
          `sign-in.spec.ts`. The same test passed in the pull request's runs and in the rerun. The cause isn't known, and
          the failure is handed on to be fixed on its own

- [x] **4.3 Prove criteria 14 to 17 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** The band and the large card are shown aimed on staging with real films, and the Owner has judged the band,
    with the evidence recorded beside each criterion.

    - On staging at `ebbb0479`, the Owner judged the four example films, the large card and a still with nothing found,
      and found all of them good. The server's log and its records, read before and after, show which visits were first
      views

## Implementation Notes

- **No detector check runs on TMDB's stills,** and none is committed or recreated. Local and test runs use the
  public-domain photograph; on staging the site detects as it does in use, and only time and memory are measured
- **A frozen clock never runs out.** `freezegun` freezes `time.monotonic`, so in a test with a frozen clock a held lock
  is waited for without end. Each worker's own temporary folder keeps its lock free
- **Replace the image host, not our code.** Tests use `StillStub`, or patch `TMDBImageClient.get_still` where a route
  holds its own service, as the current tests patch `TMDBApiClient`. The lock, the detector and the database stay real
- **Two faults are forced,** since neither happens on its own: a `connection.execute_wrapper` raising on
  `movie_stillaim`'s statements, as the save concurrency test pauses one, and in one test an `ncnn` call returning a
  failed status
- **No import cycle:** `still_aim/` and `StillAimService` import nothing from `user_movie_data`, which imports them;
  Pyright fails a cycle. The nightly query reaches the watchlist through `Movie`'s `user_movie_data` relation
- **Broad `except` clauses** in the service and the nightly run's third step log the error's type at `ERROR` without a
  traceback, since its message can quote the still's URL
- **Dates:** ADR-064's is the day it is accepted, at 4.1; the privacy policy's is the day of the merge, at 4.2.d
- **A new test that passes before its code** is shown failing against a narrow, wrong version of the rule, which is then
  restored: the contained still with an aim (2.6), the null aims (2.4 and 3.1) and the 429 cases (2.5)
- **Comments and docstrings** say what the code does, in this repository's lowercase style, with no task, requirement or
  document names

## Success Criteria

**Implemented** criteria are checked locally, and 1 to 9 and 18 in CI too. **Proven before merge** needs this branch on
staging (§ 6). **Proven after merge** is checked on staging once the change has merged, with its evidence recorded
before the work is archived.

### Implemented

- [x] 1. **The detector.** A backend test runs the committed networks on the fixture photograph and finds the face's eye
  point and the person's box where the photograph puts them, on the backend's image. (D2, D3)
    - _Evidence:_ `test_still_detector.py`: the eye point within 3px and the box within 12px of hand measurements,
      in the backend's image
- [x] 2. **The rule and the decoding.** Tests on plain numbers show D4's order, floors, sizes and shape check, two faces
  where height and area disagree won by the larger area, a sixteenth down a person's box, clipping and mapping, a still
  over 1280×960 scaled to fit, and NanoDet's distances through the per-side softmax (at stride 16, seven zeros and a one
  give 65.9px, not 112px), and YuNet's score as the square root of the product (0.95 and 0.45 give 0.654, under the
  floor). (D3, D4)
    - _Evidence:_ `test_decoding.py` and `test_rule.py`, each number named here among them;
      `test_still_detector.py` holds the scaling to 1280×960
- [x] 3. **The record.** Tests show the constraints refusing a lone fraction, one outside 0 to 1 and a non-positive
  aspect; "nothing found" stored; a failed download, decode or detection stored as nothing, and a failed detection
  followed by a successful retry; and a path over 255 characters skipped with no download. (D1)
    - _Evidence:_ `test_still_aim_model.py` matches each refusal to its constraint; `test_still_aim_service.py`
      holds the rest, each failure followed by a success
- [x] 4. **The download.** Tests show the fixed host, no credentials and no redirect followed. A body over 2 MB and an
  image wider or taller than 1280 pixels are refused. Against the real client, three slow responses are each refused at
  most 3 seconds plus a small margin after the request began, measured from its start: headers delayed past 3 seconds,
  headers delayed 2.4 seconds then a trickling body, and a body that would finish just past the deadline. Each refusal
  is logged with the film's ID and the error's type, with neither the path nor the message, and stored as nothing. (D5,
  D7)
    - _Evidence:_ `test_tmdb_image_client.py` runs the real client against a scripted server, each slow case ending
      between 2.75 and 3.35 seconds; `test_still_aim_service.py` holds what is logged and stored
- [x] 5. **The lock.** Tests show two threads of one process, and two processes, detecting one at a time; one kept
  waiting past 1 second, on a different still from the holder's, stores nothing, gets no aim and is detected on its next
  read; a second miss of the same still finds the first's record under the lock and detects nothing. (D6)
    - _Evidence:_ `test_still_aim_service.py`, with a paused thread and with a second process holding the lock
- [x] 6. **The film page's read.** Tests show a miss detecting and answering the aim, a hit answering it without a
  download, and an unsaved film's page aimed. (D7, D8)
    - _Evidence:_ `test_movie_detail_aim.py`, through the route
- [x] 7. **Saves.** Tests show detection after adding a film to the watchlist, moving one from the watchlist into Next
  Up, a second press that restores a place and a toast's Undo; none after a log, a rating or a Like; and a second press
  still reversing at 119 seconds with detection in the save; at 120 seconds it saves as an ordinary save, which detects
  only if it joins a list. A failure storing the record still answers the save as it would have, with the still left for
  recovery. (D7)
    - _Evidence:_ `test_save_aims.py`, through the API; in the 119-second case the download itself passes the two
      minutes
- [x] 8. **The nightly run.** Tests show expired records deleted before the cards, even when the card refresh fails;
  listed stills without a record detected after the cards; a detection started with 5 seconds left and none with less;
  the count of listed stills without a record reported; step 3's query failing logged, the count reported unavailable
  and the stale-card report still run; and the stale-card report last. (D1, D7)
    - _Evidence:_ `test_refresh_movie_cards.py`, by the command's own clock
- [x] 9. **The lists.** Tests show `get_library` filling `backdrop_aim` from records with no download, in two queries on
  a page of films with stills and records, in each sort Home and the Library use, Home's queue included; other builders
  leaving it null; and the schema with no drift from the API. (D8)
    - _Evidence:_ `test_library_service.py`, in all seven sorts, `test_watchlist_endpoint.py` and
      `test_response_factories.py`; regenerating the schema and types changes nothing
- [x] 10. **The placement.** Unit tests show `HeroArtwork`'s position for an aim, a focus point, no aim and a contained
  still. A browser test on the `local` target, with a fixture aim off-centre on both axes, far enough that the fallback
  misses it by more than the tolerance on each axis a frame crops (such as 45% across, about 23px on the 390px card),
  shows the band at 390px, 800px, 1280px and 1920px and the large card at 390px, where it crops the sides, and 1280px
  placing the still where D9 puts it on both axes, within a pixel, before and after a resize. (D9)
    - _Evidence:_ `HeroArtwork.test.tsx`, and `still-placement.spec.ts` in Chromium at all six widths, each before
      and after a resize
- [x] 11. **The documents.** ADR-064 reads `Accepted` with its date, ADR-060's and ADR-062's Status lines name it, and
  the documents D11 lists say what it says. (D11)
    - _Evidence:_ the three Status lines, and TECHNICAL-OVERVIEW, the service-layer, type safety and testing
      strategies, QUICK-REFERENCE and the deploy README

Added by the 2026-12-21 amendment:

- [x] 18. **The read's limit.** Tests show the 61st film page read in a minute from one address refused with 429 and
  `Retry-After`, with no TMDB request and no download; two accounts at one address counted apart; search, browse, now
  playing, upcoming and suggestions still available once it is reached; and the privacy policy naming film pages among
  the requests it counts. (D7, D11)
    - _Evidence:_ `test_catalog_limits.py`, `queryClient.test.ts`, `MovieDetail.test.tsx` and
      `PrivacyPolicy.test.tsx`

### Proven before merge

- [x] 12. **Memory.** On staging, the backend stays at least 16 MB inside its 640 MB limit, room for the downloads
  waiting for the lock, while a third process, as the nightly run is, detects on two public-domain images, 1280×960 (the
  largest network input) and 1280×1280 (the largest decode D5 admits), beside two workers that have loaded the networks.
  (D3, D5, D6)
    - _Evidence:_ on staging at `940eafe1`, after both workers had detected: 433 MB at most of the 624 MB allowed,
      at 1280×960, and 393 MB at 1280×1280, in two runs of ten detections at each size, with no swap used and no
      kill
- [x] 13. **Time.** On staging, a fresh film page request (not served from the browser's cache) for a still with no
  record, confirmed in the database before it, and a path of 255 characters or fewer, is timed, download and detection
  apart, with the server's log showing both ran, and the times recorded. (D5, D7)
    - _Evidence:_ on staging at `940eafe1`, eight stored films whose stills had no record and paths of 31 or 32
      characters. In the order opened, each request, its download and its detection: 1,075, 139 and 477 ms; 851, 86
      and 375; 963, 113 and 416; 885, 110 and 416; 826, 89 and 363; 794, 90 and 345; 824, 106 and 363; 916, 106 and
      451. The service logged each one, and eight records were stored

### Proven after merge

- [x] 14. **The band.** On staging, signed in, in light and dark mode, for the four example films at 390px, 800px,
  1280px and 1920px windows, the main face sits as high as the frame allows and clear of the poster and back link: above
  the fade from 800px up, and on a phone wherever the still has room (at 390px Dr. Strangelove's eye line stops 59%
  down, the still's limit). Mad Max shows the figure and the car. The Owner judges it. (D9)
    - _Evidence:_ on staging at `ebbb0479`, the Owner viewed Fight Club, The Grand Budapest Hotel, Mad Max: Fury Road
      and Dr. Strangelove, asked to do so signed in, at the four widths and in both modes, and judged them good. All
      four stills have a stored aim
- [x] 15. **The large card.** On staging, signed in, in light and dark mode, Home's large card places its still by D9 at
  390px and 1280px: where the still can move far enough, the eye line sits a third of the way down, above the panel for
  a title of one or two lines. (D9)
    - _Evidence:_ the Owner added Fight Club, whose still has an aim, to their watchlist, where the server's record
      puts it first, and judged the large card good, asked to view it at both widths and in both modes. The save was
      accepted, so they were signed in
- [x] 16. **First view.** On staging, signed in, in light and dark mode, a fresh film page request (not served from the
  browser's cache) for a still with no record, confirmed in the database before it, stores a record and answers with its
  aim, or with an empty aim when nothing is found, unless the lock wait runs out or a step fails. At least one example
  has an aim, and its band is placed by it on that view. (D7)
    - _Evidence:_ three films had no record until the Owner opened them, each then aimed within the request: The Grand
      Budapest Hotel (669 ms), Mad Max: Fury Road (659 ms) and Dr. Strangelove (1,240 ms). The Owner was asked to open
      the first in light mode and the others in dark, which the server can't show, and judged their bands good. Fight
      Club already had a record
- [x] 17. **Fallback.** On staging, signed in, in light and dark mode, a still with nothing found looks as it does
  today. (D9)
    - _Evidence:_ Apocalypse Now, recorded with nothing found and answered without an aim, looked right to the Owner,
      asked to view it in both modes. `HeroArtwork.test.tsx` holds its position to the one used before
