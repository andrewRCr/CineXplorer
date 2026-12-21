# PRD: Still Focus

**Type:** Technical
**Form:** detailed · RFC
**Class:** Heavy
**Status:** Ready for Implementation
**Created:** 2026-12-15

---

## 1. Introduction / Context

`HeroArtwork` crops a film's still to its frame with CSS `object-fit: cover` and places it at one fixed point: its
`objectPosition` is the film's `focusPoint` when it has one, else 50% across and 28% down. Only Home's hero films have
a point: 96 of the 135 curated films in `FEATURED_FILMS` (`backend/apps/movie/featured.py`) carry a hand-set
`FilmFocusPoint`, sent as `FeaturedMovieSchema.focus_point`. Every other still is cut at the same slice, wherever its
subject is.

Two new frames crop a still for any film:

- **The film page's band** (`FilmDetailStill`). It runs across the top of the page at every width, as wide as the
  window, and fades to the page's background from 55% of its height, with the poster over its foot at the bottom left
  and the back link at the top left. It is 180px tall below 768px, 260px from 768px to 1023px and
  `clamp(300px, 23.4375vw, 440px)` from 1024px. At nearly every width it is much wider than a 16:9 still, so it crops
  top and bottom. On the built page, the fixed place cut faces or the subject on all four example films (Fight Club,
  The Grand Budapest Hotel, Mad Max: Fury Road, Dr. Strangelove) at desktop sizes.
- **Home's large card** (`LargeFilmCard`). It leads Home's watchlist section with one film, 320px tall from 1024px and
  260px below. A text panel holds a label, the title and one line of facts. Below 1024px it runs the card's full width
  along its foot; from 1024px it sits at the left, 24px above the foot, as wide as its text up to 500px. For a title of
  one or two lines its top sits 44% to 62% of the way down the card. The card crops the sides where it is narrower than
  the still's shape, in windows below about 478px (374 by 260 in a 390px window); wider, it crops top and bottom.

Both frames, and the stored `Movie.backdrop_path` that Home's card and this work's saves read, came from two changes now
on `main`: the film page redesign (ADR-060) and the film cards (ADR-062). This work is built against them (§ 5).

A person can't set a point for the whole catalog, and the band is the film page's first impression. This work finds
the faces in each still on the server, or the figure when there is no face, stores one aim per still, and has both
frames place the still by it. Launch waits on it.

**The detection test (2026-12-11 to 2026-12-14).** Face and person detectors ran over TMDB's 1280px stills (`w1280`)
of 163 films, placed in mock-ups of both frames beside today's place: eight films in every frame from 390px to 1920px,
the other 131 films on Home's curated list, and 24 animated or lesser-known films. The Owner judged the aim far better
than today on average, with some stills he'd have aimed differently. The rule this work ships (D4) was run on all 163
and its changes judged before this document. The test's files that held TMDB content were deleted when the design's
review ended (2026-12-15); the figures below were checked against them at that review.

## 2. Goals

1. In the band and the large card, the still's main face, or with no face its tallest figure, sits a third of the way
   down the frame wherever the frame leaves the still room to move that far.
2. Whenever the read carries an aim, the still is placed before it first paints, with no script measuring the frame.
3. Each still is detected once per record, and the nightly run deletes records once they are four months old, well
   inside TMDB's six-month caching limit. A page waits on detection only when its still has no record.
4. Detection fits the backend container: one at a time, inside its 640 MB limit beside the app and the nightly run.
5. No film needs hand work.

## 3. Non-Goals

- **Home's hero** keeps its hand-set points and its `focus_point`. Its films take the detected aim on their film pages
  and the large card, since a hero point is a crop offset for the hero's frame and can't be reused in another.
- **Posters, people's photos** and any image the site shows whole are left as they are.
- **No tool to correct a still by hand.** A later change could let the admin edit a record's aim, with a flag that
  keeps it, without changing what is stored.
- **No detection in the browser, and no saliency crop.**
- **No tuning for animation** beyond the rule's checks: a cartoon with nothing found keeps today's place.
- **No detector version.** A rule change clears the records (D1).
- **No change to database backups or restores.** Their copies follow the backup retention (D1).
- **No change to the band's or the large card's layout,** which the film page redesign and the film cards own.
- **No test or comparison of the detector's results on TMDB's stills** (D10).

## 4. Proposed Design

### D1. The record

A new model in the `movie` app, `StillAim`, beside `BlacklistedMovie`:

- **`backdrop_path`:** the still's TMDB path, unique, at most 255 characters like `Movie.poster_path`. The record is
  keyed by path, not by film, because a film page can be read for a film with no `Movie` row
  (`MovieService.get_movie_by_id` updates a stored row but never creates one).
- **`aim_x` and `aim_y`:** where the subject is, as fractions of the still's width and height, both empty when nothing
  was found.
- **`aspect_ratio`:** the still's width over its height.
- **`created_at`** and **`updated_at`.**

Database constraints keep `aim_x` and `aim_y` both set or both empty and each within 0 to 1, and `aspect_ratio`
positive. Its migration stays clear of the `core` migration the film cards add.

- **What is stored.** "Nothing found" is stored as an empty aim, so a still isn't searched on every view. A failed
  download, decode or detection is not stored, so the next attempt tries again.
- **Long paths.** A path over 255 characters, which an unsaved film's page can still carry, is skipped: no download,
  no record, today's place.
- **Expiry.** TMDB's terms forbid caching information obtained from TMDB for more than six months, and the record's key
  is TMDB's path. The nightly run deletes records more than four months old (D7), and the still is detected again by
  D7's recovery. That also clears records for paths TMDB no longer uses.
- **Copies.** This work owns the live table. Copies of the database in backups and restores follow the backup
  retention ADR-037 records, as stored film data does: uploaded backups go after 30 days, local copies are removed at
  30 days, and a restore stays locked until the nightly maintenance, which deletes expired records first, succeeds.
- **No detector version.** If the rule changes, the records are cleared and the stills are detected again as they are
  needed.

### D2. The networks and packages

- **Packages.** `ncnn` (BSD-3), `numpy` and `pillow`, pinned with hashes in the backend's requirement files like its
  other packages. `ncnn` brings `requests`, `tqdm` and `portalocker`, which its model zoo uses for downloads. The
  backend stays on its current base image, `python:3.13-alpine3.24`: `ncnn`, `numpy` and `pillow` publish builds for
  Alpine's C library (musl) on x86-64 and ARM64. The installed packages add about 125 MB, which takes the
  production image from about 186 MB to about 309 MB, so CI's check of its size (`ci.yml`, "Check backend image size")
  allows 350 MB where it allowed 300 MB.
- **Faces: YuNet** (`face_detection_yunet_2023mar.onnx`, MIT, from OpenCV's model zoo), converted once to ncnn's format
  with `pnnx` on a developer's machine, never in the image. Each of its 12 reshape layers is then set to take any
  length, so the network runs on the whole 1280px still. A problem with the conversion stops the build and returns to
  the Owner.
- **People: NanoDet-m** from NanoDet's own ncnn release: v0.4.0's `ncnn-nanodet-m.zip`, the same archive as v0.3.0's
  `nanodet_m_ncnn_model.zip`. The repository's owner published it as a release asset of the Apache 2.0 repository,
  whose README sets no separate terms for its models, so it is committed under that licence. No licence names the files
  themselves; that is the reading recorded.
- **Where they live.** The four network files (YuNet's about 120 KB, NanoDet-m's about 1.9 MB) are committed in
  `backend/apps/movie/still_aim/networks/` with their licences and a README giving each source, release, archive and
  file hashes, and YuNet's conversion steps.
- **Not used:** ncnn's model zoo (`ncnn.model_zoo`), which on a missing or changed file downloads from a personal GitHub
  repository and writes lock files beside the weights, so it fails on a read-only folder; and the NanoDet-m files that
  zoo downloads, a conversion kept in an assets repository that carries no licence.
- **Loading.** Each process loads both networks with `ncnn.Net` on its first detection, under the lock (D6), and keeps
  them. Each runs on one thread.

### D3. Finding the subject

The code is our own, about 70 lines of numpy after OpenCV's YuNet decoding and ncnn's NanoDet example. The test's
decoder, which holds no TMDB content, is kept with this work's notes outside the repository as the build's reference.

- **Faces.** YuNet runs on the whole 1280px still, padded with zeros at the right and bottom to a multiple of 32, in BGR
  channel order, as raw 0–255 values with no mean or scale. A still larger than 1280×960 is first scaled down, keeping
  its shape, to fit within it; TMDB's backdrops are 16:9, and older ones 4:3, so this bounds the detector's memory
  without touching ordinary stills. At strides 8, 16 and 32, a box's centre is its cell plus the predicted offset and
  its size the exponential of the predicted size, both times the stride. A face's score is the square root of the
  product of its class and object scores, each clipped to 0–1 first (0.95 and 0.45 give 0.654, under the face floor).
  Each eye landmark is its cell plus the predicted offset, times the stride, and the face's eye point is the middle of
  its two eye landmarks.
- **People.** NanoDet-m runs on the still resized (bilinear) to 640px on its long side, padded to a multiple of 32
  split evenly on both sides, any odd pixel at the bottom or right, in BGR order. The padding is zeros added before the
  mean (103.53, 116.28, 123.675) is subtracted and the result multiplied by the scale (0.017429, 0.017507, 0.017125),
  channel by channel in BGR order. Only COCO's person class is read; the network already applies a sigmoid to its class
  scores. At strides 8, 16 and 32, each cell's box comes from four distances from its centre (half a cell in): left,
  top, right and bottom. Each side's eight raw values go through a softmax, and the side's distance is the sum of each
  bin's probability times its index, 0 to 7, times the stride.
  Candidates are ranked by their person score, not by the best score of any class as ncnn's example does, and the 1,000
  highest at each stride are kept.
- **Floors.** Faces scoring under 0.7 and people under 0.5 are dropped before merging.
- **Merging.** Faces and people apart, overlapping boxes are merged greedily: the highest score is kept, and any box
  overlapping it by more than 0.3 (intersection over union) is dropped.
- **Mapping.** Both corners of each box are mapped back to the still, then boxes and eye points are clipped to it. Only
  then does D4 choose, so an aim always lies within the still.

### D4. The rule

1. **A face:** the largest face by clipped box area, among faces whose clipped box is at least 2% of the still's
   height. The aim is its eye point.
2. **Else a person:** the tallest person whose box is taller than it is wide and at least 15% of the still's height.
   The aim is the box's centre across and a sixteenth of the way down it.
3. **Else nothing found:** the frame keeps today's place.

The floors are D3's: faces 0.7, people 0.5.

### D5. The download

The server downloads TMDB's 1280px still, `https://image.tmdb.org/t/p/w1280{path}`, whatever size each frame loads for
display, through its own client, `TMDBImageClient`, not `TMDBApiClient`, whose `__init__` sets the API's host and whose
`prepare_headers` adds its credentials and JSON headers.

- It sends no credentials and follows no redirects.
- It gives up after 3 seconds in all and refuses a body over 2 MB, checked as it reads.
- Pillow reads the image's size from its header and refuses one wider or taller than 1280 pixels before decoding it.
  TMDB's `w1280` is never wider than 1280, so no backdrop is refused.
- Tests replace it at this client.

### D6. One detection at a time

The backend container is capped at 640 MB (`mem_limit` in `docker-compose.prod.yml`). It runs two gunicorn workers with
four threads each (`gunicorn.conf.py`), and the nightly `refresh_movie_cards` runs in it as a third process, through
`compose exec`. Each process's networks, with numpy and Pillow, take about 40 MB once loaded, all three can hold them
at once, and a detection peaks about 150 MB above that.

- **The lock.** One detection runs at a time in the container, under an exclusive `fcntl.flock` on a file in the
  system's temporary folder. Each attempt opens the file itself, so the lock keeps apart two threads of one worker as
  well as two processes. It covers loading the networks, decoding the image to pixels and the detection, not the
  download.
- **Waiting.** A page read, a save and the nightly run each wait at most 1 second for the lock. One that can't take it
  in time stores nothing and the frame keeps today's place; the still is left for D7's recovery.
- **Memory while waiting.** A waiting request holds only its downloaded file, within D5's 2 MB cap, so the eight
  request threads add at most 16 MB beside a detection.
- **Under the lock.** Whoever takes the lock looks the still's record up again and uses one stored while it waited. It
  stores its own result before releasing the lock, so two misses of one still detect it once.

### D7. Where detection runs

Detection runs in three places, each making sure a still has a record before a frame needs it. A `StillAimService` in
the `movie` app does the work: it returns a still's record, detecting on a miss, and looks up many paths' records in one
query.

- **The film page's read.** `MovieService.get_movie_by_id` detects on a miss before it replies, for any film, stored or
  not. A view of a still with no record waits for the download and the detection: about 35 ms of detection
  on a desktop CPU, plus the download and the server's slower CPU.
    - **Its limit** (Owner, 2026-12-21). The route, `GET /api/movies/{tmdb_id}`, allows 60 reads a minute, counted by
      account when signed in and by IP address when signed out, as search, browse, now playing and upcoming do: its own
      `MovieReadThrottle` counter, applied by `_get_throttled_catalog_user`. It runs before the TMDB request, so a
      refused read costs no request, download or detection. It answers 429 with `Retry-After`, and the film page shows
      its error state.
- **A save that lists a film.** After `UserMovieDataService.save` commits, and before it replies, it detects when the
  save left the film on the watchlist or in Next Up where it wasn't before, and the film's stored row has a still whose
  path has no record.
    - **What it covers.** Keyed on the save's result, it covers adding a film, moving one from the watchlist into Next
      Up, and both ways of undoing a mark that restore a place: a second press that reverses a watchlist, Like,
      watched, rating or Favorites mark under ADR-055's conditions, and the toast's Undo, an ordinary save of the
      earlier values through `useUserMovieState`'s `saveMutationOptions`.
    - **When Home is aimed.** Where the film's row has its still's path, the save stores the still's record before it
      replies, so Home's large card is aimed, when the detection finds a subject, at Home's next fresh read of its list
      (D8). A lock wait that runs out or a failure leaves it to recovery (D9, Reads without an aim).
    - **What never detects.** A save that leaves both lists as they were, such as a log, a rating or a Like.
    - **The second press's window.** `MarkMemory.take`'s two-minute check runs inside the save's transaction, before any
      detection, so a detection can't push a press past its window.
- **The nightly run.** `refresh_movie_cards` runs in four steps:
    1. It deletes records more than four months old (D1), so neither a failing card refresh nor the stale-card report
       skips it. A failure in an earlier maintenance step still does; the four-month expiry leaves about two months for
       that. A failed delete ends the run with an error, so maintenance reports it and a restore stays locked (D1).
    2. It refreshes the cards, as today.
    3. It detects for films on any watchlist or in Next Up whose stored still has no record, after the cards, so an
       image never delays a card. It starts a detection only while at least 5 seconds of its 20 minutes remain, by the
       command's own clock: 3 for the download, 1 for the lock and 1 for the detection and a first load. So, like the
       card loop, it can run past 20 minutes by at most one. It reports how many listed films' stills still lack a
       record. This step covers listed films stored before this work ships, stills whose path changed and records that
       aged out.
    4. It reports stale cards last, as today. That report stops the nightly script when it fires.

    If step 3 fails as a whole, such as its query for listed stills, the run logs the error's type, reports the count as
    unavailable, and still goes on to step 4.
- **Recovery.** A listed film's still with no record, never detected or expired, gets one from the first of: its film
  page read, a save that puts the film on a list it wasn't on, or a nightly run with time left at step 3. A film stored
  before the film cards added `backdrop_path` gets its path from its film page read, which also detects, or from the
  nightly refresh; Home shows no still for it until then.
- **Scale** (Owner, 2026-12-14). Near ADR-043's estimate of about 5,000 cards a night, the cards can fill the 20
  minutes. Listed stills without a record then wait for recovery's other two routes, and the reported count shows it.
  Nothing is reserved from the cards' time.
- **Failure.** Nothing in the aim's step ever fails a page read, a save or the refresh: not the download, the decode
  or the detection, and not reading or storing the record. A save has already committed, so it answers as it would
  have without the aim. A failure is logged with the film's TMDB ID and the error's type, never the path or the error's
  message, which can quote the URL; nothing is stored, and the frame keeps today's place until recovery (above).

### D8. What carries the aim

- **`MovieListItemSchema` gains `backdrop_aim`**, which `MovieDetailSchema` inherits: `{ x, y, aspect }`, the record's
  aim and aspect ratio, or null when the still has no record or nothing was found.
- **The film page's read** fills it from D7's detection or the stored record.
- **`UserMovieDataService.get_library`** fills it from stored records, which Home's watchlist reads, by annotating the
  page's own query with the record matched on the film's `backdrop_path`. A Library page stays at the two queries
  ADR-026 records (the count and the page). That is a lookup, never a detection. Other list builders leave it null.
- **`homeWatchlistQuery`** stays fresh for five minutes (`staleTime` in `queryClient.ts`), so an aim found by another
  read or save reaches Home's card at its next fresh read of the list. That is accepted (D9, Reads without an aim).
- **Home's hero** keeps `FeaturedMovieSchema.focus_point` unchanged.
- The generated `openapi.json` and `frontend/src/types/api.ts` carry the field.

### D9. Placing the still

`HeroArtwork` gains an optional `aim` input, `backdrop_aim`'s shape. `FilmDetailStill` passes the film's
`backdrop_aim`, and `LargeFilmCard` passes the list item's. Home's hero keeps `focusPoint` and `mirrored`; a frame never
takes both an aim and a focus point. A contained still (`contained`) shows whole and ignores the aim, and `sources` is
unchanged.

- **Placement.** The aim's eye line goes a third of the way down the frame and is centred across, clamped so the still
  covers the frame. On an axis the frame crops, the still's offset is `target × frame − aim × scaled`, clamped between
  `frame − scaled` and 0, where `scaled` is the still's size on that axis under `cover`. On an axis it fits exactly,
  the clamp leaves no travel.
- **In CSS, with no measuring script.** The picture box becomes a size container (`container-type: size`), and the
  image's `object-position` is written in container units from the aim and the aspect ratio. Across: `scaled` is
  `max(100cqw, 100cqh × aspect)`, the target `50cqw`. Down: `scaled` is `max(100cqh, 100cqw ÷ aspect)`, the target
  `100cqh ÷ 3`. The browser applies it before the still first paints and as the frame resizes, before the image has
  loaded, since the aspect ratio comes with the aim.
- **Reach.** The eye line lands a third of the way down only where the frame leaves the still room to move that far.
  Elsewhere the clamp stops the still at its edge, the best any crop of that frame can do.
    - On a 390px phone the band's still can move 39px: Dr. Strangelove's eye line lands 59% down, in the fade, and
      Seven Samurai's 18% down.
    - Where the large card is narrower than the still's shape, in windows below about 478px, the still can't move up or
      down. The aim works only across, and Dr. Strangelove's eye line lands 66% down, behind the panel. Wider, the card
      crops top and bottom like the band.
- **What a third clears**, where the eye line reaches it:
    - The band's fade (from 55%), and its poster and back link, which cover only the corners. Where the band crops only
      top and bottom, a face at the still's left edge stays at the left and can sit under the back link on phones: Once
      Upon a Time in the West at 390px and 640px, 1 of the test's 140 aimed stills. That is accepted.
    - On the large card, the panel for titles of one or two lines, whose top sits 44% to 62% of the way down. A longer
      title's panel can reach the eye line, and a subject at the card's lower left can sit behind the wide layout's
      panel, since that card can't move the still across.
- **Fallback.** A still with no aim keeps today's 50% across and 28% down.
- **Reads without an aim** (Owner, 2026-12-15). A read can come back without an aim: before any detection of the still
  (on Home, until D7's recovery reaches it), after a lock wait, or after a failed download, decode or detection. The
  frame keeps today's place until a fresh read brings one. Home waits for its list's next fresh read (D8). The film page
  shows `movieDetailQuery`'s cached data while it refetches, so there the still can move once after it first paints.
  Both are accepted.

### D10. Tests

- **The detector** runs on a public-domain photograph of a person, committed as a fixture with its source and licence:
  the face's eye point and the person's box land where the photograph puts them. TMDB's stills can't be committed.
- **The decoding, the rule and the placement** are tested on plain numbers: the floors, sizes, shape check and order
  of D4, clipping and mapping, and D9's offsets on each axis, at the clamp and with no travel.
- **The service and its three callers** run the real detector on the fixture, served by a replaced `TMDBImageClient`,
  with the real database and lock.
- **No more checks on TMDB's stills** (Owner, 2026-12-14). No test or comparison of the detector's results runs on
  them again. The site's own detection runs on TMDB's stills, in production and on staging, as the feature does.
  Staging times it and measures its memory without checking what it finds, and the Owner judges the built pages.

### D11. Documents

- **ADR-064, "Aim film stills at the faces in them, found on the server",** reads `Accepted` with its date before
  merge. It supersedes in part ADR-060 (the band's default crop) and ADR-062 (the large card's 50% and 28%), and their
  Status lines name it. It quotes TMDB's clauses and records the reading (§ 5) and the network files' licence
  reading.
- **TECHNICAL-OVERVIEW** names the new packages and the detection in the backend, and the `movie` app's record.
- **The service-layer strategy's inventory** names `StillAimService`.
- **The deploy README's nightly jobs** describe `refresh_movie_cards`'s four steps and the count it reports.
- **The three accounts of browser coverage,** in TECHNICAL-OVERVIEW, QUICK-REFERENCE and the testing strategy, describe
  the placement's browser test.
- **The privacy policy** adds film pages to the requests it counts by account or IP address (D7), with the merge's date
  as its effective date. The policy and the terms are otherwise read again at build against what is on `main` by then,
  and are expected to stay as they are (§ 6).

## 5. Design Decisions

- **D1: detect on the server, store by path, reuse while the record lasts,** over keeping today's fixed place, which
  cuts faces on the example films; setting points by hand, which no one can do for every film; a saliency crop in the
  page (smartcrop.js), which on five films was better on Dr. Strangelove, worse on Seven Samurai and Everything
  Everywhere All at Once (it chose bodies over faces), mixed on Psycho and unchanged on Dune: Part Two; and a face model
  in the browser, which adds a model and its runtime to the page weight, runs on every view, and moves the crop once it
  has run (TMDB's image server allows the read, answering a cross-origin request with
  `access-control-allow-origin: *`, checked 2026-12-15). Of the eight films the test showed in every frame, six aimed
  better (Dune: Part Two, Dr. Strangelove, Everything Everywhere All at Once, The Grand Budapest Hotel, Seven Samurai,
  Mad Max: Fury Road), Fight Club about the same, and Psycho worse: its two faces are too far apart for one band, so it
  aims at Perkins and cuts Janet Leigh's face at the top. **Store where the subject is, not a crop offset:** `focusPoint`
  is a CSS `object-position`, whose meaning depends on the frame's shape, and the two frames crop different axes.
  **Four months,** inside TMDB's six. **Copies follow the backup retention** (Owner, 2026-12-14). **Rolling back
  reverses the migration first** (§ 6), since the purge goes with the code; the reversal follows the deploy README's
  rollback, under ADR-036. _ADR:_ new, ADR-064, superseding ADR-060 and ADR-062 in part (D11).
- **D2: ncnn on the backend's current Alpine image** (Owner, 2026-12-11), over OpenCV on Debian slim and a separate
  detection image. The deciding factors are fit, not quality: OpenCV publishes no build for Alpine's C library, so that
  route switches the base image in all three stages of `backend/Dockerfile` for no gain (below); ncnn is the only route
  run whole on today's image; and its packages are about half the size. A separate image adds a service and gains
  nothing once ncnn runs on Alpine. **YuNet converted to ncnn** (Owner, 2026-12-11), over the RetinaFace model ncnn's
  zoo ships (InsightFace's `mnet.25`), which aimed about the same with no conversion, but InsightFace offers its trained
  models "for non-commercial research purposes only", and this is a deployed site. **NanoDet's own release,** over the
  zoo's files, which nothing licenses for redistribution. Measured on a desktop CPU, one thread, on each route's own
  base image, with the NanoDet-m files ncnn's zoo downloads; NanoDet's release files measured the same, within 1 ms
  and 2 MB:

  | | ncnn on Alpine: YuNet and NanoDet-m | OpenCV on Debian slim: YuNet and NanoDet-Plus |
  | --- | --- | --- |
  | Faces, people per still (median) | 20 ms, 15 ms | 24 ms, 13 ms |
  | Memory once loaded, peak | 40 MB, 187 MB | 90 MB, 207 MB |
  | Packages added | about 125 MB, on a 48 MB base | about 260 MB, on a 122 MB base |
  | What ran | the whole chain on 139 stills, decoded | faces, and NanoDet-Plus's network undecoded, on 30 |

  Converted YuNet gave the same largest-face eye point as OpenCV's, within 1% of the still, on all 139 stills tested;
  the whole chain on Alpine, with the zoo's NanoDet-m files, aimed from the same source as the test, within 1%, on all
  139. The shipped rule, with the release files, was compared on all 163 films (D4). _ADR:_ covered by ADR-064.
- **D2: raise the image's size limit to 350 MB** (Owner, 2026-12-21), over deleting numpy's bundled tests from the image.
  That saves about 15 MB and lands near 294 MB, where the next package updates could pass the limit again. _ADR:_ `none`,
  a tactical choice: a threshold in CI.
- **D3: our own decoding,** over OpenCV, which isn't available on Alpine. **The floors before merging,** which pick as
  the test did, since merging keeps the highest score first and a box above the floor can only be suppressed by another
  above it, and merge far fewer boxes. Mapped with D3's exact corners, the test's outcomes were unchanged. _ADR:_
  covered by ADR-064.
- **D4: the rule** (Owner, 2026-12-14), the rule judged with three changes judged on all 163 films: a person floor of
  0.5, up from 0.45, with a box taller than it is wide, which removes the wrong hits on Lost Highway and the shark the
  release files find on Jaws; clipping; and NanoDet's release, with which Persona's wrong hit went. Paprika's went with
  the rule as a whole. Against the rule judged, it changed what was aimed at, or moved the aim by more than 2% of the
  still, on 11 stills, and the Owner accepted them; eight more moved by at most 1%. **The face floor stays at 0.7:**
  Jurassic Park's false face scores 0.81, above at least 14 real faces, Seven Samurai's (0.76) among them, so no face
  floor removes it alone; the Owner accepted it. Apocalypse Now and Jaws keep today's place. Nothing is found on about
  9% of stills (13 of 139 in the test), and animation is hit and miss. _ADR:_ covered by ADR-064.
- **D5: detect on `w1280`,** the size the Owner judged: detecting on stills scaled to 780px changed what was aimed at,
  or moved the aim by more than 5%, on 20 of 139, Dr. Strangelove among them. **Its own client,** since the API's
  carries its host, credentials and JSON handling. **3 seconds** (Owner, 2026-12-15): with the lock's 1 second, a first
  view waits at most about 4 seconds for the download and the lock, plus the detection, which staging times (§ 7). On
  the desktop the detection took about 35 ms. _ADR:_ covered by ADR-064; the limits are `none`, tactical choices.
- **D6: one detection at a time, by `flock`,** over a lock per process, which lets three detections' peaks stack in
  640 MB, and over POSIX record locks, which don't keep a process's own threads apart. **1 second** (Owner, 2026-12-15).
  **Decoding under the lock,** so waiting requests hold only capped files. **Rechecking under the lock,** over a second
  detection that would find the row only at insertion. _ADR:_ covered by ADR-064; the wait is `none`, a tactical choice.
- **D7: detection in three places** (Owner, 2026-12-11 and 2026-12-14), over detecting only in the nightly run, which
  would give every first view today's place. **A save detects after it commits, keyed on its result,** so every way a
  film comes onto a list is covered and the second press's two-minute window is unaffected. **The nightly scale limit
  is accepted** (Owner, 2026-12-14). _ADR:_ covered by ADR-064.
- **D7: limit the film page's read** (Owner, 2026-12-21), over leaving it unlimited, which #274 chose on purpose when it
  limited the other four reads, since a details read never takes more than one page from TMDB. This work changes that
  cost: a still with no record adds up to 3 seconds of download, 1 second of waiting and a detection on the server's one
  CPU, to a read anyone can make signed out, so a script or crawler opening many film pages could hold all eight request
  threads. Also over limiting only first detections, which counts visitors all the same and adds a second rule. _ADR:_
  `none`, a tactical choice: the existing limit, which has no ADR, on one more route.
- **D8: the aim on the list item,** inherited by the detail, over separate fields, and **filled only by `get_library`**,
  over a lookup in every list builder, since only Home's watchlist shows a large card. **Home's five-minute cache is
  accepted** (Owner, 2026-12-14). _ADR:_ covered by ADR-064; the field's name and shape are `none`, tactical choices.
- **D9: placement in CSS container units,** over measuring the frame in a layout effect: the browser places the still
  before it paints and as it resizes, with nothing to run or test for timing, and Home's hero (`FilmHero`) already
  uses container queries. **A third of the way down,** which clears the band's fade and the large card's panel for most
  titles. **The back link over a face at the still's left edge** (1 of 140) **and a cached film page's one move** are
  accepted (Owner, 2026-12-14 and 2026-12-15). **Home's hand-set films take the detected aim** on their film pages and
  the large card (Owner, 2026-12-11): the 96 points are crop offsets for the hero's frame. _ADR:_ covered by ADR-064.
- **D10: a public-domain fixture,** since TMDB's stills can't be committed, and **no more checks on TMDB's stills**
  (Owner, 2026-12-14). _ADR:_ covered by ADR-064.
- **D1 and D10: build on the reading that TMDB's machine-learning clauses don't reach this** (Owner, 2026-12-11 and
  2026-12-14).
    - **§ 1.C.** TMDB's API terms (last updated 2023-10-20) say, in the list "In addition, You must not:": "Use the TMDB
      APIs or TMDB Content in connection with, including for training, a machine learning (ML) or artificial
      intelligence (AI) based Application." § 1.A reserves the same use to TMDB.
    - **§ 2.A.** Among the commercial uses that need a separate agreement: "Training or validating a machine learning or
      artificial intelligence system (including large language models and Chatbots) using TMDB content, collecting data
      sets containing TMDB Content for such training or validation, or providing archived or cached data sets
      containing TMDB Content to another person or entity for such training or validation."
    - **The reading.** The clauses are aimed at AI products, and at training or validating AI systems on TMDB's content.
      This work uses a face detector to choose a web page's crop. The Owner, 2026-12-14: "our target is good web app UX,
      not training or validating AI or machine learning". The words read wider than that aim, so ADR-064 quotes them and
      records the reading. The same question would face a model in the browser.
    - **The test's use of TMDB's stills.** It looked at where the crop lands in mock-ups of the frames. Its other runs
      on the stills, with no frame, compared detectors, model files, still sizes and selection rules, and timed
      networks. The Owner's reading covers every run: each served choosing and checking the detector this site ships
      for its crop. Nothing was trained or shared.
    - **Caching.** The same § 1.C list forbids caching "for longer than 6 months, any information obtained through or
      from TMDB". ADR-026 keeps stored film data within it through the nightly refresh; a record holds TMDB's path, so
      records age out the same way (D1).
    - Writing to TMDB to confirm the reading is the Owner's option and doesn't hold the build.
    - _ADR:_ covered by ADR-064.
- **No correcting a still by hand in this work** (Owner, 2026-12-11): a hand-set aim for every film isn't possible.
  _ADR:_ `none`; a scope boundary that meets none of the criteria.
- **One work unit:** the detection and its record show nothing without a frame to use them, and the frames have
  nothing to use without the detection. _ADR:_ `none`; it meets none of the five criteria.
- **Built after the film cards and the redesign merge** (Owner, 2026-12-11). Both would change `HeroArtwork`,
  `MovieListItemSchema` with `get_library`, and the generated `openapi.json` and `types/api.ts`. D7's save and nightly
  hooks read `Movie.backdrop_path`, which the cards add to `movie_card_fields`, and the large card's aim needs the card
  itself. The band must be on `main` before this work aims it. _ADR:_ `none`; a build order.
- **The privacy policy changes in one place** (Owner, 2026-12-11, amended 2026-12-21): film pages join the requests it
  counts (D7, D11). The rest stays as it is. It says the server "sends TMDB the text as you type it into
  a film search and when you submit a search. It sends nothing that identifies you." Downloading stills sends nothing
  about anyone, like the film details it already fetches. It says the site "saves each film's details from TMDB": an
  aim is computed here, not taken from TMDB, and says nothing about a user. Faces are found, not recognized: one point
  per still is kept, with no face boxes and no identity. _ADR:_ `none`; no published statement changes.

**ADRs this work delivers:** ADR-064, new, superseding ADR-060 and ADR-062 in part.

## 6. Cross-cutting Considerations

### Security and privacy

- The download goes only to `image.tmdb.org` over HTTPS, with no credentials, no redirects, a 2 MB cap and a 1280-pixel
  limit on each side read from the header before decoding (D5).
- No face data is kept: one point per still, no boxes, no identity. Nothing about a user is sent to
  TMDB or kept with a record.
- The film page's read, which anyone can make signed out, is limited to 60 a minute for each account or IP address
  (D7), so one visitor can ask for at most 60 detections a minute.
- Logs carry the film's TMDB ID and the error's type, never the path or the error's message, which can quote the URL,
  and nothing about a user (D7).
- New packages touch an area the development rules list for the privacy policy, so the texts are read again at build
  (D11). Beyond the added count, the policy's current statements stay true (§ 5).

### Performance

- **Detection:** about 20 ms for faces and 15 ms for people per still on a desktop CPU, one thread; the server's single
  vCPU is slower and is measured on staging (§ 7).
- **Memory:** about 40 MB per process once loaded, a detection's peak about 150 MB above that, one at a time (D6). The
  workers' baseline in the 640 MB container hasn't been measured; staging measures it (§ 7). If it doesn't fit, the
  container's limit or D7 reopens. The droplet has 2 GB, and the four services' limits add up to 1,216 MB.
- **Pages:** a film page read waits on detection only when its still has no record. A Library read stays at two queries.
  The browser runs nothing.
- **Image:** the backend image grows by about 125 MB of packages, plus about 2 MB of network files, to about 309 MB,
  under CI's raised limit of 350 MB (D2).

### Testing

D10 sets what is tested and on what. Backend tests replace only `TMDBImageClient` and TMDB's API client, at their
clients, with the real database, lock and detector. Two faults that don't happen on their own are forced: a database
statement that raises and, in one test, an `ncnn` call that reports failure. Frontend unit tests check `HeroArtwork`'s
position for an aim, a focus point, no aim and a contained still. A browser test checks the placed still in both frames
(§ 7).

### Migration and rollout

- One migration adds `StillAim` in the `movie` app. Nothing is backfilled by hand: listed films' stills are detected by
  the nightly run within its time, and others on their first view.
- **Staging before merge.** Staging holds one change at a time and redeploys from `main`. This branch is published by a
  manual CI run and deployed to staging by hand, with the Owner's approval, to measure memory and time (§ 7), and holds
  staging until that is recorded.
- **Rolling back** follows the deploy README's rollback with its schema reversal: the newer image, which still holds
  this work's migration, reverses it first, which drops the table, and only then is the older code deployed. So no
  record outlives the purge that goes with the code, and the frames fall back to today's place. This covers a revert
  after merge, whose own deploy runs the older image's `migrate` and can't reverse it, and releasing staging from an
  unmerged deployment of this branch.

### Size

About 2,500 to 3,500 changed lines with tests, estimated from the parts and not measured:

| Part | Changed lines |
| --- | --- |
| The record with its expiry, and the service with its download and lock | 700 to 900 |
| The decoding, merging and mapping, and the rule | 300 to 400 |
| Hooks into the page read, list saves and the nightly run, the schemas and the generated types | 400 to 550 |
| Packages, the image and the type stub for `ncnn` | 100 to 150 |
| `HeroArtwork`'s placement, used in the band and the large card, with unit and browser tests | 600 to 800 |
| ADR-064 and documents | 250 to 350 |

Not counted: about 500 lines of vendored files (the two network definitions and their licences; the weights are
binary), and the hashes the pinned requirement files gain, which are generated.

`ncnn` is a compiled module with no type files (no `.pyi` or `py.typed`), so its calls are untyped under the backend's
strict Pyright settings. As for `allauth`, `environ` and the other untyped packages in `backend/stubs/`, a small stub
types the calls used. The droplet's architecture is assumed to be x86-64; ncnn publishes musl builds for x86-64 and
ARM64.

### User-facing impact

The film page's band and Home's large card show the still's faces, or its figure, where today they often cut them. A
still with no record may take a moment longer on its first view. Stills with nothing found look as they do today.
Someone who opens more than 60 film pages in a minute sees the page's error state until the next minute.

## 7. Success Criteria

**Implemented** criteria are checked locally, and 1 to 9 and 18 in CI too. **Proven before merge** needs this branch on
staging (§ 6). **Proven after merge** is checked on staging once the change has merged, with its evidence recorded
before the work is archived.

### Implemented

1. **The detector.** A backend test runs the committed networks on the fixture photograph and finds the face's eye
   point and the person's box where the photograph puts them, on the backend's image. (D2, D3)
2. **The rule and the decoding.** Tests on plain numbers show D4's order, floors, sizes and shape check, two faces
   where height and area disagree won by the larger area, a sixteenth down a person's box, clipping and mapping, a
   still over 1280×960 scaled to fit, and NanoDet's distances through the per-side softmax (at stride 16, seven zeros
   and a one give 65.9px, not 112px), and YuNet's score as the square root of the product (0.95 and 0.45 give 0.654,
   under the floor). (D3, D4)
3. **The record.** Tests show the constraints refusing a lone fraction, one outside 0 to 1 and a non-positive aspect;
   "nothing found" stored; a failed download, decode or detection stored as nothing, and a failed detection followed
   by a successful retry; and a path over 255 characters skipped with no download. (D1)
4. **The download.** Tests show the fixed host, no credentials and no redirect followed. A body over 2 MB and an image
   wider or taller than 1280 pixels are refused. Against the real client, three slow responses are each refused at most
   3 seconds plus a small margin after the request began, measured from its start: headers delayed past 3 seconds,
   headers delayed 2.4 seconds then a trickling body, and a body that would finish just past the deadline. Each refusal
   is logged with the film's ID and the error's type, with neither the path nor the message, and stored as nothing.
   (D5, D7)
5. **The lock.** Tests show two threads of one process, and two processes, detecting one at a time; one kept waiting
   past 1 second, on a different still from the holder's, stores nothing, gets no aim and is detected on its next read;
   a second miss of the same still finds the first's record under the lock and detects nothing. (D6)
6. **The film page's read.** Tests show a miss detecting and answering the aim, a hit answering it without a download,
   and an unsaved film's page aimed. (D7, D8)
7. **Saves.** Tests show detection after adding a film to the watchlist, moving one from the watchlist into Next Up, a
   second press that restores a place and a toast's Undo; none after a log, a rating or a Like; and a second press
   still reversing at 119 seconds with detection in the save; at 120 seconds it saves as an ordinary save, which
   detects only if it joins a list. A failure storing the record still answers the save as it would have, with the
   still left for recovery. (D7)
8. **The nightly run.** Tests show expired records deleted before the cards, even when the card refresh fails; listed
   stills without a record detected after the cards; a detection started with 5 seconds left and none with less; the
   count of listed stills without a record reported; step 3's query failing logged, the count reported unavailable
   and the stale-card report still run; and the stale-card report last. (D1, D7)
9. **The lists.** Tests show `get_library` filling `backdrop_aim` from records with no download, in two queries on a
   page of films with stills and records, in each sort Home and the Library use, Home's queue included; other builders
   leaving it null; and the schema with no drift from the API. (D8)
10. **The placement.** Unit tests show `HeroArtwork`'s position for an aim, a focus point, no aim and a contained still.
    A browser test on the `local` target, with a fixture aim off-centre on both axes, far enough that the fallback
    misses it by more than the tolerance on each axis a frame crops (such as 45% across, about 23px on the 390px card),
    shows the band at 390px, 800px, 1280px and 1920px and the large card at 390px, where it crops the sides, and
    1280px placing the still where D9 puts it on both axes, within a pixel, before and after a resize. (D9)
11. **The documents.** ADR-064 reads `Accepted` with its date, ADR-060's and ADR-062's Status lines name it, and the
    documents D11 lists say what it says. (D11)

Added by the 2026-12-21 amendment:

18. **The read's limit.** Tests show the 61st film page read in a minute from one address refused with 429 and
    `Retry-After`, with no TMDB request and no download; two accounts at one address counted apart; search, browse, now
    playing, upcoming and suggestions still available once it is reached; and the privacy policy naming film pages among
    the requests it counts. (D7, D11)

### Proven before merge

12. **Memory.** On staging, the backend stays at least 16 MB inside its 640 MB limit, room for the downloads waiting for
    the lock, while a third process, as the nightly run is, detects on two public-domain images, 1280×960 (the largest
    network input) and 1280×1280 (the largest decode D5 admits), beside two workers that have loaded the networks.
    (D3, D5, D6)
13. **Time.** On staging, a fresh film page request (not served from the browser's cache) for a still with no record,
    confirmed in the database before it, and a path of 255 characters or fewer, is timed, download and detection apart,
    with the server's log showing both ran, and the times recorded. (D5, D7)

### Proven after merge

14. **The band.** On staging, signed in, in light and dark mode, for the four example films at 390px, 800px, 1280px and
    1920px windows, the main face sits as high as the frame allows and clear of the poster and back link: above the
    fade from 800px up, and on a phone wherever the still has room (at 390px Dr. Strangelove's eye line stops 59% down,
    the still's limit). Mad Max shows the figure and the car. The Owner judges it. (D9)
15. **The large card.** On staging, signed in, in light and dark mode, Home's large card places its still by D9 at
    390px and 1280px: where the still can move far enough, the eye line sits a third of the way down, above the panel
    for a title of one or two lines. (D9)
16. **First view.** On staging, signed in, in light and dark mode, a fresh film page request (not served from the
    browser's cache) for a still with no record, confirmed in the database before it, stores a record and answers with
    its aim, or with an empty aim when nothing is found, unless the lock wait runs out or a step fails. At least one
    example has an aim, and its band is placed by it on that view. (D7)
17. **Fallback.** On staging, signed in, in light and dark mode, a still with nothing found looks as it does today. (D9)

## 8. Open Questions

None.

## Amendments

- **2026-12-21.** A design audit against `main`, once the film cards and the film page redesign had merged, found the
  film page's read open to anyone with no request limit while this work makes a read cost more. It now has the limit
  the other film reads have (D7), which adds one line to the privacy policy (D11, § 5) and criterion 18. D11 also names
  the three accounts of browser coverage, and § 1 no longer calls the frames unmerged.
- **2026-12-21.** Task generation found that CI fails a backend production image of 300 MB or more, which this work's
  packages pass: 185.8 MB on `main`, 121.4 MB of packages measured from their musl builds, and 2 MB of network files.
  The limit rises to 350 MB (D2, § 5, § 6).
- **2026-12-21.** Task generation found that criteria 3, 7 and 8 need two failures no test can cause on its own: no image
  makes `ncnn` fail, and the test database doesn't fail by itself. § 6 now lets tests force them.
- **2026-12-21.** The task list's review found that a failed delete of old records had no stated outcome, while a restore
  relies on it (D1). It ends the nightly run with an error (D7).
