# Task List: Still Focus

**PRD:** `prd-still-focus.md`
**Created:** 2026-12-21
**Branch:** `technical/still-focus`
**Base Branch:** `main`
**Status:** In Progress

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

- [ ] **1.1 The packages install on the current image, typed and under the size limit — D2**

    **Goal:** `ncnn`, `numpy` and `pillow` load on both of the backend's images from hashed locks, Pyright checks the
    calls into `ncnn`, and CI's size check passes with room for package updates.

    - [ ] **1.1.a Pin the packages**
        - In `backend/requirements/req.in`, each with a comment saying what it is for: `ncnn == 1.0.20261020` (it is
          versioned by date, so a range means little), `numpy >= 2.5.5, < 2.6` and `pillow >= 13.0.0, < 14.0`
        - Run `backend/requirements/lock.sh`; the lock brings `tqdm` and `portalocker`, and `requests` is already there
        - Rebuild the worktree's `dev` image and update `.venv-backend`, which Pyright reads. All three publish CPython
          3.13 builds for Alpine (x86-64 and ARM64), the CI runner, macOS and Windows

    - [ ] **1.1.b Type the `ncnn` calls in `backend/stubs/ncnn/__init__.pyi`**
        - Only what 1.4 calls: `Net` with its `opt.num_threads`, `load_param`, `load_model` and `create_extractor`; the
          extractor's `input` and `extract`; `Mat` with `from_pixels`, `from_pixels_resize`, `PixelType`,
          `substract_mean_normalize` (the library's own spelling), its size and its `numpy` conversion;
          `copy_make_border` and `BorderType`
        - `load_param`, `load_model`, `input` and `extract` return a status, zero for success, and raise nothing when
          they fail: type it, so 1.4 can check it
        - Follow `backend/stubs/environ/`: name the library's version and how to upgrade the stub

    - [ ] **1.1.c Raise CI's limit in `.github/workflows/ci.yml`, "Check backend image size", to 350,000,000 bytes**
        - Build the `production` target and measure it with that step's own command. About 307 MB is expected here and
          about 309 MB at 1.4.d; a larger figure is reported before going on

- [ ] **1.2 The network files are committed with their sources and licences — D2**

    **Goal:** Anyone can tell where each network file came from and under what licence, check that it is unaltered, and
    repeat YuNet's conversion.

    - [ ] **1.2.a Commit the four files in `backend/apps/movie/still_aim/networks/`**
        - `face_detection_yunet_2023mar.param` and `.bin`, the converted YuNet whose 12 reshape layers take any length,
          and `nanodet_m.param` and `.bin` from NanoDet's release. All come from the PRD test's kept files
        - First check NanoDet's two files against the release archive. Then repeat YuNet's conversion from
          `face_detection_yunet_2023mar.onnx`, with `pnnx` 20261020 (the version current when the test converted it) and
          `pnnx yunet.onnx inputshape=[1,3,640,640]`, and compare it with the kept files: the same weights, and a
          `.param` that differs only in the 12 reshapes. A problem with the conversion stops the task and goes to the
          Owner
        - `.gitattributes`: `*.param text eol=lf` and `*.bin binary`, so the hashes hold on every checkout
        - The commit hook warns above 1 MB (`nanodet_m.bin` is 1.9 MB); that is expected

    - [ ] **1.2.b Add the licences and a `README.md` beside them**
        - YuNet's MIT licence and NanoDet's Apache 2.0 licence, as their repositories publish them
        - The README gives each file's source, release, archive and SHA-256, the reading that NanoDet's release falls
          under its repository's licence, and YuNet's conversion steps as just repeated: the ONNX file's hash, `pnnx`'s
          version and command, the edit to the reshapes, and the hashes expected. They run on a developer's machine
        - It names no path on any machine and nothing from `.arc/`

- [ ] **1.3 The networks' raw output becomes boxes, and the rule picks the aim — D3, D4**

    **Goal:** Every number in D3's decoding and in D4 is held by a test on plain arrays, so both can be checked without
    a network or an image. 1.4 tests how the image is prepared.

    - [ ] **1.3.a Write the decoding's tests in `backend/apps/movie/tests/unit/still_aim/test_decoding.py`**
        - Faces: a cell's box and eye point at strides 8, 16 and 32; a score as the root of the product of its two
          scores, each clipped to 0 to 1 first (0.95 and 0.45 give 0.654, dropped by the 0.7 floor)
        - People: the distances through each side's softmax (at stride 16, seven zeros and a one give 65.9px, not
          112px), from a centre half a cell in; only the person class read, ranked by its own score; the 1,000 highest
          at a stride kept; the 0.5 floor
        - Merging: an overlap above 0.3 dropped and one at 0.3 kept, the higher score winning, faces and people apart
        - Mapping: both corners back to the still through the resize and the split padding, an odd padding pixel at the
          bottom or right, then boxes and eye points clipped to the still
        - An output with the wrong number of cells or values raises, rather than reading as nothing found
        - Expect tests to FAIL initially

    - [ ] **1.3.b Write the rule's tests in `backend/apps/movie/tests/unit/still_aim/test_rule.py`**
        - A face wins over a taller person; two faces where height and area disagree go to the larger clipped area; a
          face under 2% of the still's height is passed over
        - The tallest person, only when the box is taller than wide and at least 15% of the still's height, aimed at its
          centre across and a sixteenth of the way down; a square box is passed over
        - Nothing left gives no aim. Each floor is tested at its edge and just under it
        - Expect tests to FAIL initially

    - [ ] **1.3.c Implement `still_aim/decoding.py` and `still_aim/rule.py` - tests should now PASS**
        - Numpy in, plain dataclasses out, with no `ncnn`, Django or file access. Boxes are corners in the still's own
          pixels; the rule returns the aim as fractions of the still's width and height, or `None`
        - The build's reference is the test's decoder with its shipped rule, kept with this work's notes outside the
          repository. Where the reference and D3 or D4 differ, the PRD wins

- [ ] **1.4 The detector finds a real face and a real person — D3, D10**

    **Goal:** The committed networks, run by our code on the backend's image, put the eye point and the person's box
    where a photograph shows them.

    - [ ] **1.4.a Choose and commit the photograph in `backend/apps/movie/tests/images/`**
        - One person, whole figure and face in view, in the public domain, no more than 640px on its long side: a
          smaller still takes less memory, and up to four test workers can detect at once
        - A `README.md` beside it gives its source and why it is in the public domain
        - Measure the eye point and the person's box on the photograph by hand and record them in the test before the
          detector first runs, never from its output
        - Show the Owner the photograph, with its source, before it is committed

    - [ ] **1.4.b Write tests in `backend/apps/movie/tests/integration/test_still_detector.py`**
        - The eye point and the person's box within a stated tolerance of the measured ones, and the aim at the eye
          point
        - The photograph with the head painted over aims a sixteenth down the person's box; a plain gray still finds
          nothing and still gives its aspect ratio
        - The photograph enlarged past 1280×960 still gives its eye point within the tolerance
        - What each network is given, read back as arrays from plain stills of known colors: YuNet's in BGR order at raw
          values, with zeros added at the right and bottom to a multiple of 32; NanoDet's 640px on its long side, padded
          evenly with any odd pixel at the bottom or right, then each channel, padding included, less its mean and times
          its scale, in BGR order
        - A 1280×1200 still reaches YuNet at 1024×960, and one of 1280×960 at its own size; the larger one's aspect
          ratio and boxes are still its own. The test fails with the limit removed
        - A network file that can't be read raises, and the next call loads the networks and succeeds
        - Bytes that are not an image, and a cut-off image, raise
        - Expect tests to FAIL initially

    - [ ] **1.4.c Implement `still_aim/detector.py` - tests should now PASS**
        - `find_subject(image: bytes)` returns the aim's two fractions, or neither, with the still's aspect ratio;
          `find_faces` and `find_people` give the boxes it chose from
        - It decodes with Pillow, scales a still larger than 1280×960 to fit, and runs YuNet then NanoDet-m, each on one
          thread. Preparing each network's input, with D3's padding, channel order and scaling, is a function of its own
        - Any status but zero from `ncnn` raises. Both networks load with `ncnn.Net` on the process's first call and are
          kept only once both have loaded whole. The module takes no lock: 2.3's service holds it around the call

    - [ ] **1.4.d Check that the test container holds four detections at once, and the image's final size**
        - Run the detector's tests on all four workers together (`-n 4 --dist each`) in the worktree's backend container
          and record its peak memory against its 1,024 MB limit. If it doesn't fit, stop and report
        - Build the `production` image again, now with the networks and the photograph, and record its size against 350
          MB with CI's own command

### **Phase 2:** A film page's still is aimed on its first view

_Mode:_ `slice` — closes, with Phase 3, on a still detected by the server and placed by its aim in both frames.

- [ ] **2.1 Each still has at most one record, holding a whole aim or none — D1**

    **Goal:** The database itself refuses a record that no frame could use, and the table can be added and dropped
    without touching stored films.

    - [ ] **2.1.a Write tests in `backend/apps/movie/tests/integration/test_still_aim_model.py`**
        - Refused by the database: either fraction alone, either one below 0 or above 1, an aspect ratio of zero or
          less, and a second record for a path
        - Stored: both fractions at 0 and at 1, and both empty with an aspect ratio
        - The migration applies beside stored films and reverses, dropping the table, as
          `core/tests/integration/test_models.py` tests `Movie`'s; rolling back a release depends on the reversal
        - Expect tests to FAIL initially

    - [ ] **2.1.b Add `StillAim` to `backend/apps/movie/models.py` with migration `0002` - tests should now PASS**
        - `backdrop_path` (`CharField` 255, unique), `aim_x`, `aim_y`, `aspect_ratio`, `created_at`, `updated_at`, and a
          named check constraint for each rule
        - It is not registered in the admin: correcting a still by hand is out of scope

- [ ] **2.2 The server downloads a still within fixed limits — D5**

    **Goal:** A slow, redirecting or oversized answer from the image host costs a request at most 3 seconds and 2 MB,
    and never reaches the decoder.

    - [ ] **2.2.a Write tests in `backend/apps/movie/tests/integration/test_tmdb_image_client.py`**
        - The real client against a local server, in the manner of
          `core/tests/integration/test_tmdb_upstream_failures.py`
        - The local server sees `/t/p/w1280` and the still's path, and no credentials, even where the environment
          supplies a proxy login or a `.netrc`
        - The client's own `base_url` is exactly `https://image.tmdb.org`. With the path the local server sees added to
          it, that is the whole address
        - An image with a complete header and cut-off pixels is accepted and returned: the client reads the header
          alone, since decoding waits for the lock
        - Refused: a redirect, without following it; any other status than 200; a body over 2 MB, whether or not its
          length is declared, without reading the rest; an image 1281 pixels wide or tall, from its header. 1280×1280 is
          accepted
        - Refused at most 3 seconds plus a small margin after the request began: headers held past 3 seconds; headers at
          2.4 seconds and then a trickling body; a body that stops part way; and a body that would finish just past the
          deadline. The local server is a helper that 2.3's tests also use
        - Expect tests to FAIL initially

    - [ ] **2.2.b Implement `backend/apps/movie/services/tmdb_image_client.py` - tests should now PASS**
        - `TMDBImageClient.get_still(backdrop_path: str) -> bytes`, with its scheme and host alone in a `base_url` class
          attribute that a test can point elsewhere. Each refusal raises an exception whose type names the limit
        - The 3 seconds cover the whole request. A client's own timeout covers each wait, not the sum, so every wait
          gets only the time left, and the clock is read again after the last byte

- [ ] **2.3 A still with no record is detected once, one at a time in the container — D1, D6, D7**

    **Goal:** Any caller can ask for a still's record and get it, or nothing, within a bounded wait, with no second
    detection of the same still, no two detections at once, and no failure passed on.

    - [ ] **2.3.a Keep the test suite off the network and each test worker on its own lock**
        - In `backend/apps/conftest.py`, for every test in both apps. `TMDBImageClient.base_url` points to a closed
          local port (`closed_local_port`), chosen for each test, so a test that sets up no still gets a real refused
          connection: without this, today's film page, save and nightly tests would reach TMDB
        - Each worker has its own temporary folder, through `TMPDIR` with `tempfile`'s cached folder cleared, so a child
          process a test starts opens the same lock file
        - 2.2's tests set `base_url` on their own client, and its test of the real address reads the original, which the
          fixture hands over
        - `StillStub(TMDBImageClient)` in `backend/apps/movie/tests/still_stub.py`, in the manner of `TMDBStub`: it
          serves the image given for each path, records the paths asked for, and fails on any other

    - [ ] **2.3.b Write tests in `backend/apps/movie/tests/integration/test_still_aim_service.py`**
        - A miss stores the photograph's aim and returns it; the next call returns it with no download; "nothing found"
          is stored and not searched again; no still, or a path of 256 characters, gives nothing with no download
        - A failed download, decode (a cut-off image) or detection stores nothing and returns nothing, and the next call
          succeeds. So does a database error while reading or storing the record. No image makes `ncnn` fail, so that
          one test makes its `extract` return a failed status, as `ncnn` reports failure, and fails if the status goes
          unchecked; the database error is a `connection.execute_wrapper` raising on `movie_stillaim`'s statements
        - Each of 2.2's refusals, made by the real client against its local server, ends the same way
        - Each failure, a wait that runs out included, logs the film's TMDB ID and the error's type, and neither the
          path nor the message; a success logs the ID, the process's ID, and the download's, the wait's and the
          detection's times
        - Two threads, the first paused as it stores its record. The second is served a cut-off image, whose decoding
          fails, so the log shows whether it was decoded outside the lock. On another still it waits 1 second, logs only
          that its wait ran out, stores nothing and gets nothing, and its next call, now served the photograph, detects
          it. On the same still, released in time, it returns the first's record and logs no failure
        - Another process holding the lock has the same effect, and its release lets the next call detect
        - Expect tests to FAIL initially

    - [ ] **2.3.c Implement `still_aim/lock.py` and `services/still_aim_service.py` - tests should now PASS**
        - The lock: an exclusive `fcntl.flock` on a file in the temporary folder, which is asked for and opened at each
          attempt, tried without blocking until 1 second has passed
        - `StillAimService(image_client=None).aim_for(backdrop_path, tmdb_id) -> StillAim | None` never raises. It looks
          the record up, downloads outside the lock, looks it up again under the lock, detects, and stores the result
          with `get_or_create` before releasing the lock
        - It logs to `cinexplorer.movie`, which production prints at `INFO`. The success line is what shows on staging
          that a download and a detection ran, how long each took, and which web worker ran them: the production format
          has no process ID of its own

- [ ] **2.4 The film page's read answers with the still's aim — D7, D8**

    **Goal:** Anyone opening any film, saved or not, gets its still's aim with the page's data on the first view, and no
    fault in finding the aim costs them the page.

    - [ ] **2.4.a Write tests in `backend/apps/movie/tests/integration/api/test_movie_detail_aim.py`**
        - Through `GET /api/movies/{tmdb_id}`: a miss detects and answers the aim; a second read answers it with no
          download; a film with no `Movie` row is aimed, and still gains no row
        - `backdrop_aim` is null, and the page complete, when nothing is found, when the film has no still, when the
          path of a film with no `Movie` row is over 255 characters, when the download fails, and when the record can't
          be read or stored. A stored film with such a path keeps its 502 (`test_stored_movie_detail.py`)
        - Expect tests to FAIL initially

    - [ ] **2.4.b Implement - tests should now PASS**
        - `backdrop_aim` on `MovieListItemSchema` (`backend/apps/movie/schemas.py`): `x`, `y` and `aspect`, or null for
          no record or an empty aim, made from a record in one place that 3.1 also uses. `MovieDetailSchema` inherits it
        - `backend/apps/user_movie_data/tests/integration/test_watchlist_endpoint.py` compares a whole film, so its
          expected response gains a null `backdrop_aim` here; run that app's tests too
        - `MovieService` takes a `StillAimService` as it takes its TMDB client, and `get_movie_by_id` asks for the aim
          last, after a stored film's row is updated
        - The `test_tmdb_logging` command also calls `get_movie_by_id`; a detection there is harmless

    - [ ] **2.4.c Regenerate `frontend/openapi.json` and `frontend/src/types/api.ts`**
        - `npm run generate-types --prefix frontend`, against this worktree's backend, then the frontend's type-check

- [ ] **2.5 The film page's read is limited, and the privacy policy says so — D7, D11**

    **Goal:** A visitor's 61st film page read in a minute is refused before it costs a TMDB request, a download or a
    detection, no other read is affected, and the policy names every request the site counts.

    - [ ] **2.5.a Write tests**
        - `backend/apps/movie/tests/integration/api/test_catalog_limits.py`: the 61st film page read in a minute from
          one address answers 429 with `Retry-After`, with no TMDB request and no download; two accounts at one address
          are counted apart; search, browse, now playing, upcoming and suggestions still answer; the next minute allows
          reads
        - That file's TMDB stand-in accepts only searches and lists, so it gains a film's details with credits and a
          still, beside a `StillStub`. The refused read is for a film whose still has no record, so a missing download
          shows the refusal
        - `frontend/src/lib/__tests__/queryClient.test.ts`: a read answered 429 is sent once, under the app's own retry
          rule. `MovieDetail.test.tsx`: a 429 shows "Error Loading Movie"; its renderer never retries, so it can't show
          the first
        - `frontend/src/pages/legal/__tests__/PrivacyPolicy.test.tsx`: the counted requests include film pages
        - Expect tests to FAIL initially, except the two 429 cases, which today's code passes: show each failing against
          a wrong rule (429 retried; 429 read as "Movie Not Found"), then restore the rule

    - [ ] **2.5.b Implement - tests should now PASS**
        - `get_movie_detail` in `backend/apps/movie/api.py` takes its user from `_get_throttled_catalog_user` with its
          own `MovieReadThrottle("movie-detail")`, as its neighbors do
        - The "Abuse limits" item in `PrivacyPolicy.tsx` adds film pages to the requests counted by account or IP
          address. Its effective date is set to the day of the merge, at 4.2.d

- [ ] **2.6 The band places its still by the aim — D9**

    **Goal:** A film page's still stands with its subject a third of the way down the band wherever the band leaves
    room, before the image has loaded and with no script measuring it.

    - [ ] **2.6.a Write tests in `HeroArtwork.test.tsx` and `FilmDetail.images.test.tsx`**
        - `HeroArtwork` with an aim, in frames of set sizes, against offsets worked out in the test from D9's
          arithmetic: a wide frame that crops top and bottom, a narrow one that crops the sides, the clamp at each edge
          of each axis, and an axis with no travel
        - jsdom resolves container units only against a container with a size of its own, so the test sets the picture's
          width and height, then reads the image's computed `object-position` in pixels
        - A focus point, no aim (50% and 28%) and a contained still are placed as today, the last even with an aim
        - `FilmDetail.images.test.tsx`: the band's still is placed by the film's aim, and at 50% and 28% without one
        - Expect tests to FAIL initially

    - [ ] **2.6.b Implement - tests should now PASS**
        - `HeroArtwork` takes `aim`, in `backdrop_aim`'s shape. With one, and not contained, its picture box is a size
          container and the image's `object-position` is D9's clamped offsets in `cqw` and `cqh`, from the aim and its
          aspect ratio. Its sources are unchanged
        - `FilmDetail` passes the film's `backdrop_aim` through `FilmDetailStill`

    - [ ] **2.6.c Run `e2e/movie-detail.spec.ts`, whose band has no aim and must not change**

- [ ] **2.7 The production container holds a detection within its memory limit — D6**

    **Goal:** A design that can't fit 640 MB is found here, where D7 or the limit can still be reopened cheaply, rather
    than on staging.

    - [ ] **2.7.a Write the measuring script, kept in this work's own folder and not committed**
        - It runs inside the container through `manage.py shell`, as the third process the nightly run is. It detects on
          the test photograph, which the image carries with the tests, resized to 1280×960 and to 1280×1280, under the
          service's lock, and stores nothing
        - A second, separate process samples the container's memory every few milliseconds, since a detection is over in
          tens of them: the use the system can't reclaim (`memory.current` less `inactive_file`). It is first shown to
          catch an allocation of a known size held as briefly
        - It reports the highest sample, the detecting process's own peak (`ru_maxrss`), each web worker's memory, and
          any out-of-memory kill. 4.2 runs the same script on staging

    - [ ] **2.7.b Measure the `production` image with `--memory 640m` and no swap beyond it, beside throwaway Postgres
      and Redis containers**
        - Migrate, start its own gunicorn configuration with two workers, and have each worker run one detection on the
          test photograph as it starts, through a configuration file mounted for this run. No request reaches TMDB
        - The script then runs, twice. At most 624 MB passes, 16 MB inside the limit
        - Anything higher stops the work and goes to the Owner: the PRD says the container's limit or D7 reopens

### **Phase 3:** Home's large card is aimed

_Exit criterion:_ in Chromium, the placement spec shows the band and the large card placing an off-centre aim where D9
puts it, before and after a resize, and the backend's tests show every way a film is listed leaving its still a record.

- [ ] **3.1 A list read carries the stored aims in the same two queries — D8**

    **Goal:** Home's watchlist brings its first film's aim with it, and a Library page costs what it costs today.

    - [ ] **3.1.a Write tests**
        - `backend/apps/user_movie_data/tests/integration/test_library_service.py`: `get_library` fills `backdrop_aim`
          from records, and leaves it null for a film with no still, no record or an empty aim; nothing is downloaded
        - Two queries on a page of films with stills and records, in every sort, `queue` and `place` included
        - `test_watchlist_endpoint.py`: the watchlist's response carries a filled aim as `x`, `y` and `aspect`
        - `backend/apps/movie/tests/unit/services/test_response_factories.py`: a list built from TMDB's data leaves it
          null
        - Expect tests to FAIL initially. The null cases pass on the field's default, so each is shown failing against a
          builder that fills it wrongly, then the builder is restored

    - [ ] **3.1.b Implement - tests should now PASS**
        - The match of a record to a film's `backdrop_path` lives beside `StillAimService`, as the lookup for many
          stills that D7 gives it, and annotates `get_library`'s own query. 3.4 finds the missing records with the same
          match

- [ ] **3.2 The large card places its still by the aim — D9**

    **Goal:** Home's first watchlist film shows its subject above the panel wherever the card leaves room.

    - Tests first, in `LargeFilmCard.test.tsx`: the card's still is placed by the film's aim, read as in 2.6, and at 50%
      and 28% without one. Expect tests to FAIL initially
    - `LargeFilmCard` passes the film's `backdrop_aim` to `HeroArtwork` - tests should now PASS
    - Run `e2e/home-watchlist.spec.ts` and `e2e/home-watchlist-panel.spec.ts`, whose films have no aim and must not
      change

- [ ] **3.3 A save that lists a film finds its still's subject — D7**

    **Goal:** A film just put on the watchlist or in Next Up has its aim ready for Home's next fresh read, however it
    got there, and the save itself can't fail or change because of it.

    - [ ] **3.3.a Write tests in `backend/apps/user_movie_data/tests/integration/test_save_aims.py`**
        - Through the API, a record is stored after: adding a film to the watchlist; moving one from the watchlist into
          Next Up; a second press that restores a place on either list; and an Undo save that restores one
        - None is looked for after a log, a rating or a Like, or when the film's row has no still
        - A second press at 119 seconds still reverses, with a detection in the save. At 120 seconds it saves as an
          ordinary save, and detects only if that save joins a list
        - A failed download, and a failure storing the record, answer the save exactly as without the aim, with the
          user's record saved. The detection starts only once that record is committed
        - Expect tests to FAIL initially

    - [ ] **3.3.b Implement in `UserMovieDataService.save` - tests should now PASS**
        - The service takes a `StillAimService` as it takes its TMDB client. `save` asks for the aim after its
          `transaction.atomic()` block ends and before it returns, when the film is on the watchlist and `before` was
          not, or in Next Up and `before` was not: each list is compared on its own, so a move from the watchlist into
          Next Up counts
        - `move` and `delete` are untouched: neither can put a film on a list

- [ ] **3.4 The nightly run deletes old records and fills in missing ones — D1, D7**

    **Goal:** No record outlives four months, every listed film's still gets a record as time allows, and the card
    refresh and its stale report work as they do today.

    - [ ] **3.4.a Write tests in `backend/apps/movie/tests/integration/test_refresh_movie_cards.py`**
        - A record older than four months is deleted and a younger one kept, before the first card is read, and also
          when every card's refresh fails and when the stale report ends the run. A failed delete ends the run with an
          error before any card is read
        - After the cards, a still with no record is detected for a film on any user's watchlist or in Next Up, once
          however many users list it; an unlisted film's is not
        - By the command's own clock, a detection starts with 5 seconds left and none with less
        - The output gives the count of distinct stills of listed films still without a record after this run's
          detections: two films sharing a still count once, a film with no still not at all, and one whose detection
          failed is counted. When that query fails, the error's type is logged, the count is reported unavailable, and
          the stale report still runs, last
        - Expect tests to FAIL initially

    - [ ] **3.4.b Implement in `refresh_movie_cards.py` - tests should now PASS**
        - Four steps in D7's order, with four months as 120 days from `created_at` and missing stills in TMDB ID order.
          `Command` takes a `StillAimService` beside its TMDB client, and its help text names what it now does
        - A film in Next Up is always on the watchlist (`user_movie_next_up_watchlist`), so the watchlist flag finds
          every listed film

- [ ] **3.5 A browser shows both frames placing an off-centre aim — D9, D10**

    **Goal:** The painted still, not only its computed style, is where D9 puts it at each width.

    - **Waits for the inbox errand "Make the browser specs' catalogue fixtures match what the server sends".** It lands
      first, and `main` is merged in before this task. If it is still open when this task comes up, stop and ask the
      Owner
    - `frontend/e2e/still-placement.spec.ts`, on the `local` target only: the band at 390px, 800px, 1280px and 1920px
      and the large card at 390px and 1280px, signed in for the card
    - The stand-in still, served for both `w1280` and `original` in the shape the aim's `aspect` states, carries a small
      mark at the aim in a color nothing else uses. The spec finds the mark in a screenshot, within a pixel of the place
      it works out itself from D9's arithmetic, the frame's box and the still's shape, before and after a resize
    - One aim serves all six frames, such as 45% across and 36% down: the fallback misses it by more than the tolerance
      on each axis a frame crops, and its mark stays clear of the fade, the poster, the back link and the card's panel
    - Seen failing with the aim disconnected in `FilmDetailStill` and in `LargeFilmCard`, the served film unchanged,
      then passing with each restored. It scans the pages it reaches with `scanPage`, as the other specs do

- [ ] **3.6 ADR-064 records the decision, and the documents describe what was built — D2, D11**

    **Goal:** Someone new can learn from the repository why the server looks for faces, on what reading of TMDB's terms,
    and what the nightly run now reports.

    - [ ] **3.6.a Write ADR-064, "Aim film stills at the faces in them, found on the server", reading `Proposed`**
        - It records D1 to D10 as the PRD's § 5 disposes them, quotes TMDB's §§ 1.A, 1.C and 2.A clauses with the
          reading, and gives the network files' licence reading. It supersedes in part ADR-060 (the band's default crop)
          and ADR-062 (the large card's 50% and 28%), whose Status lines change when it is accepted, at 4.1
        - Its body stands without this work's planning documents. If 064 has been taken on `main`, use the next number

    - [ ] **3.6.b Update the documents**
        - TECHNICAL-OVERVIEW: the packages, the detection, the `movie` app's record, and the `ncnn` stub in its list of
          stubs, which the type safety strategy repeats
        - The service-layer strategy: `StillAimService` in the reference implementations, the service dependencies (with
          the services that now use it) and the key files, beside `TMDBImageClient`
        - The deploy README: its nightly jobs, with the four steps, the reported count, what "unavailable" means and a
          failed delete; and its restore steps, which say today that maintenance refreshes the oldest cards first and
          fails only over cards. A failed delete keeps the shell locked until maintenance succeeds
        - TECHNICAL-OVERVIEW, QUICK-REFERENCE and the testing strategy: the placement spec
        - Read the privacy policy and the terms again against what was built. Any other statement that no longer holds
          stops the task and goes to the Owner

- [ ] **3.7 Check that both frames are aimed, end to end — D7, D8, D9**

    **Goal:** The segment's exit criterion is shown to hold, with what ran recorded.

    - `node scripts/stack-check.mjs e2e` with `still-placement`, `movie-detail`, `home-watchlist`,
      `home-watchlist-panel` and `legal-pages`, each as `e2e/<name>.spec.ts`
    - `node scripts/stack-check.mjs backend apps/core apps/movie apps/user_movie_data`

### **Phase 4:** Verification

- [ ] **4.1 Verify the work** (load `archive-completed.md` § 1: criteria validation and verification review, for
  criteria 1 to 11 and 18)
    - Criteria 12 and 13 stay open for 4.2, and 14 to 17 for 4.3, as the PRD groups them; none of them stops this task
    - From here the closing workflow goes on at `archive-completed.md` § 1b. 4.2 runs inside it before § 8's merge, and
      4.3 at § 9
    - ADR-064 is set to `Accepted`, and ADR-060's and ADR-062's Status lines changed, before criterion 11 is checked

- [ ] **4.2 Prove criteria 12 and 13 on staging** (before the merge)

    **Goal:** The server that will run it is shown to have the memory and the time for a detection, on the code that
    will merge.

    - [ ] **4.2.a Publish and deploy the branch**
        - When the pull request's review is settled and before the merge (`archive-completed.md`, between §§ 7 and 8). A
          manual CI run publishes the branch's images; once `ci-ok` passes, `cinexplorer-deploy` takes the full commit.
          The run and the deploy each need the Owner's approval
        - Before this branch's first deploy, record the commit staging runs, from the deploy history. It is the one
          4.2.d returns to, and it is not recorded again if this task repeats
        - This work holds staging from here, declared to the Owner first: other code merges to `main` wait, since each
          one redeploys staging

    - [ ] **4.2.b Measure the memory (criterion 12)**
        - Open film pages with no record until the service's log lines name both web workers' process IDs, and check
          that the same two are still running. Then run 2.7's script in the backend container and record the highest use
          against 624 MB

    - [ ] **4.2.c Time a first view (criterion 13)**
        - Confirm in the database that the film's still has no record and a path of 255 characters or fewer, then time a
          fresh request, with the download's and the detection's times from the service's log line. Repeat for a few
          films and record every time, without judging what was found

    - [ ] **4.2.d Release staging, and date the policy**
        - If the merge follows at once, its own deploy replaces this one. Otherwise follow the deploy README's rollback:
          this work's image reverses the migration to `movie` `0001`, then the commit recorded at 4.2.a is deployed, so
          no record outlives the nightly delete. `main`'s latest commit may have no images, since a push of documents
          alone publishes none
        - The last commit before the merge sets the privacy policy's effective date to that day. If its checks or the
          merge's approval run into another day, the date is set and checked again
        - A later change to the detector, the lock, the client or the packages before the merge repeats this task

- [ ] **4.3 Prove criteria 14 to 17 on staging** (after the merge; load `archive-completed.md` § 9)

    **Goal:** The band and the large card are shown aimed on staging with real films, and the Owner has judged the band,
    with the evidence recorded beside each criterion.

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

- [ ] 1. **The detector.** A backend test runs the committed networks on the fixture photograph and finds the face's eye
  point and the person's box where the photograph puts them, on the backend's image. (D2, D3)
- [ ] 2. **The rule and the decoding.** Tests on plain numbers show D4's order, floors, sizes and shape check, two faces
  where height and area disagree won by the larger area, a sixteenth down a person's box, clipping and mapping, a still
  over 1280×960 scaled to fit, and NanoDet's distances through the per-side softmax (at stride 16, seven zeros and a one
  give 65.9px, not 112px), and YuNet's score as the square root of the product (0.95 and 0.45 give 0.654, under the
  floor). (D3, D4)
- [ ] 3. **The record.** Tests show the constraints refusing a lone fraction, one outside 0 to 1 and a non-positive
  aspect; "nothing found" stored; a failed download, decode or detection stored as nothing, and a failed detection
  followed by a successful retry; and a path over 255 characters skipped with no download. (D1)
- [ ] 4. **The download.** Tests show the fixed host, no credentials and no redirect followed. A body over 2 MB and an
  image wider or taller than 1280 pixels are refused. Against the real client, three slow responses are each refused at
  most 3 seconds plus a small margin after the request began, measured from its start: headers delayed past 3 seconds,
  headers delayed 2.4 seconds then a trickling body, and a body that would finish just past the deadline. Each refusal
  is logged with the film's ID and the error's type, with neither the path nor the message, and stored as nothing. (D5,
  D7)
- [ ] 5. **The lock.** Tests show two threads of one process, and two processes, detecting one at a time; one kept
  waiting past 1 second, on a different still from the holder's, stores nothing, gets no aim and is detected on its next
  read; a second miss of the same still finds the first's record under the lock and detects nothing. (D6)
- [ ] 6. **The film page's read.** Tests show a miss detecting and answering the aim, a hit answering it without a
  download, and an unsaved film's page aimed. (D7, D8)
- [ ] 7. **Saves.** Tests show detection after adding a film to the watchlist, moving one from the watchlist into Next
  Up, a second press that restores a place and a toast's Undo; none after a log, a rating or a Like; and a second press
  still reversing at 119 seconds with detection in the save; at 120 seconds it saves as an ordinary save, which detects
  only if it joins a list. A failure storing the record still answers the save as it would have, with the still left for
  recovery. (D7)
- [ ] 8. **The nightly run.** Tests show expired records deleted before the cards, even when the card refresh fails;
  listed stills without a record detected after the cards; a detection started with 5 seconds left and none with less;
  the count of listed stills without a record reported; step 3's query failing logged, the count reported unavailable
  and the stale-card report still run; and the stale-card report last. (D1, D7)
- [ ] 9. **The lists.** Tests show `get_library` filling `backdrop_aim` from records with no download, in two queries on
  a page of films with stills and records, in each sort Home and the Library use, Home's queue included; other builders
  leaving it null; and the schema with no drift from the API. (D8)
- [ ] 10. **The placement.** Unit tests show `HeroArtwork`'s position for an aim, a focus point, no aim and a contained
  still. A browser test on the `local` target, with a fixture aim off-centre on both axes, far enough that the fallback
  misses it by more than the tolerance on each axis a frame crops (such as 45% across, about 23px on the 390px card),
  shows the band at 390px, 800px, 1280px and 1920px and the large card at 390px, where it crops the sides, and 1280px
  placing the still where D9 puts it on both axes, within a pixel, before and after a resize. (D9)
- [ ] 11. **The documents.** ADR-064 reads `Accepted` with its date, ADR-060's and ADR-062's Status lines name it, and
  the documents D11 lists say what it says. (D11)

Added by the 2026-12-21 amendment:

- [ ] 18. **The read's limit.** Tests show the 61st film page read in a minute from one address refused with 429 and
  `Retry-After`, with no TMDB request and no download; two accounts at one address counted apart; search, browse, now
  playing, upcoming and suggestions still available once it is reached; and the privacy policy naming film pages among
  the requests it counts. (D7, D11)

### Proven before merge

- [ ] 12. **Memory.** On staging, the backend stays at least 16 MB inside its 640 MB limit, room for the downloads
  waiting for the lock, while a third process, as the nightly run is, detects on two public-domain images, 1280×960 (the
  largest network input) and 1280×1280 (the largest decode D5 admits), beside two workers that have loaded the networks.
  (D3, D5, D6)
- [ ] 13. **Time.** On staging, a fresh film page request (not served from the browser's cache) for a still with no
  record, confirmed in the database before it, and a path of 255 characters or fewer, is timed, download and detection
  apart, with the server's log showing both ran, and the times recorded. (D5, D7)

### Proven after merge

- [ ] 14. **The band.** On staging, signed in, in light and dark mode, for the four example films at 390px, 800px,
  1280px and 1920px windows, the main face sits as high as the frame allows and clear of the poster and back link: above
  the fade from 800px up, and on a phone wherever the still has room (at 390px Dr. Strangelove's eye line stops 59%
  down, the still's limit). Mad Max shows the figure and the car. The Owner judges it. (D9)
- [ ] 15. **The large card.** On staging, signed in, in light and dark mode, Home's large card places its still by D9 at
  390px and 1280px: where the still can move far enough, the eye line sits a third of the way down, above the panel for
  a title of one or two lines. (D9)
- [ ] 16. **First view.** On staging, signed in, in light and dark mode, a fresh film page request (not served from the
  browser's cache) for a still with no record, confirmed in the database before it, stores a record and answers with its
  aim, or with an empty aim when nothing is found, unless the lock wait runs out or a step fails. At least one example
  has an aim, and its band is placed by it on that view. (D7)
- [ ] 17. **Fallback.** On staging, signed in, in light and dark mode, a still with nothing found looks as it does
  today. (D9)
