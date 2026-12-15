# Draft: Still Focus

**Type:** Technical
**Class:** Heavy
**Readiness:** formalization-ready
**Created:** 2026-12-11

**Purpose:** Crop each film's still around the faces in it, or the figure when there is no face, wherever the site crops
a still for a film nobody set by hand: the film page's band and Home's large card. The need surfaced on the redesigned
film page. Its band cut faces or the subject on all four example films at desktop sizes, and a hand-set point for every
film in the catalog isn't possible.

---

## Problem / Motivation

`HeroArtwork` crops a still to its frame with CSS `object-fit: cover` and places it at one fixed point: its
`objectPosition` is the film's `focusPoint` when it has one, else 50% across and 28% down. Only Home's hero films can
have a point. Of the 135 curated films in `FEATURED_FILMS` (`backend/apps/movie/featured.py`), 96 carry a hand-set
`FilmFocusPoint`, sent as `FeaturedMovieSchema.focus_point`. Every other still is cut at the same fixed slice, wherever
its subject is.

Two new frames crop stills for any film, so they meet the fixed place on every still:

- **The film page's band** (the film page redesign's PRD amendment of 2026-12-11). It is a band across the top at every
  width, as wide as the window, fading to the page's background from 55% of its height, with the poster over its foot at
  the bottom left and the back link at the top left. It is 180px tall on phones (below 768px), 260px on tablets (768px
  to 1023px) and `clamp(300px, 23.4375vw, 440px)` from 1024px. At nearly every width the band is much wider than a 16:9
  still, so it crops only top and bottom. On the built page, the fixed place cut faces or the subject on all four
  example films at desktop sizes.
- **Home's large card** (the film cards' R25 to R29, as amended on 2026-12-14). It leads Home's watchlist section
  with one film, 320px tall in the wide layout (from 1024px) and 260px in the narrow one. A text panel holds a label,
  the title and one line of facts: in the narrow layout it runs the card's full width along its foot, and in the wide
  layout it sits at the left, 24px above the foot, as wide as its text up to 500px. The card uses `HeroArtwork`'s
  default place (their R28). It crops the sides only where it is narrower than the still's shape, in windows below
  about 478px (374 by 260 in a 390px window); wider, it crops top and bottom.

A person can't set points for the whole catalog, and the band is the film page's first impression. Launch waits on
this.

## Evidence: The Detection Test (2026-12-11 to 2026-12-14)

A throwaway test ran face and person detectors over TMDB's 1280px stills (`w1280`). It placed each still in mock-ups
of the band and the large card, beside today's fixed place. The mock-ups had the fade, the poster and the back link
drawn in, in light mode only.

**The stills:**

- **Eight films in every frame,** at windows from 390px to 1920px and in both large cards. They are the redesign's four
  example films (Fight Club, The Grand Budapest Hotel, Mad Max: Fury Road, Dr. Strangelove) and four from an earlier
  trial (Seven Samurai, Psycho, Everything Everywhere All at Once, Dune: Part Two).
- **The other 131 films on Home's curated list,** as a check that the aim does no harm, in the band at 390px and 1280px.
  Each was taken at its film's main backdrop, not the still the hero pins.
- **24 animated or lesser-known films,** in the band at 1280px.

**The rule judged.**

- **Faces.** Aim at the largest face YuNet scores at 0.7 or more, among faces at least 2% of the still's height, at its
  eye line.
- **People.** With no face, aim at the tallest person NanoDet scores above 0.45, among people at least 15% of the
  still's height, a sixteenth of the way down the person's box.
- **Otherwise** keep today's place.
- **In the frame,** the aim sits a third of the way down and is centred across where the frame crops the sides, clamped
  so the still always covers the frame.
- RetinaFace, compared beside YuNet, used a score of 0.8.

**What it showed:**

- **Aimed better** on six of the eight films: Dune, Dr. Strangelove, Everything Everywhere, The Grand Budapest Hotel,
  Seven Samurai (on Mifune; the others fall into the fade) and Mad Max. Mad Max has no face; the person fallback lifts
  the car and the figure out of the fade.
- **About the same** on Fight Club: no face, and the person fallback leaves the heads in the band.
- **Worse** on Psycho. Its two faces are too far apart for one band, so it aims at Perkins and cuts Janet Leigh's face
  at the top, where today shows her face and leaves Perkins' eyes in the fade.
- **Home's films** were mostly the same or better. Clear wins included A Fistful of Dollars, The Good, the Bad and the
  Ugly, The Seventh Seal, The Silence of the Lambs and The Assassination of Jesse James by the Coward Robert Ford.
- **Wrong hits.** A "face" that isn't one on Jurassic Park, and "people" on Lost Highway, Persona and Suspiria. On
  Paprika the person detector boxed a close-up face as a person, and aiming near the box's top lost her eyes.
- **Nothing found** on 13 of 139 stills (about 9%), which keep today's place.
- **Detectors.** YuNet found faces on 110 of 139 stills, people on 16 and nothing on 13. RetinaFace found faces on 108,
  people on 18 and nothing on 13. The two aimed within 5% of the still's height of each other on 103 of the 131 Home
  films. Each found a few faces the other missed.
- **Animation** was hit and miss: Akira was better, Spirited Away's faces were found, and WALL·E found nothing.
- **The Owner's judgement** of the sheets: far better than today on average, with some stills he'd have aimed
  differently, and no real difference between the two detectors.

**Further checks:**

- **At 780px.** Detecting on the same stills scaled down to 780px wide changed what was aimed at, or moved the aim by
  more than 5%, on 20 of 139, Dr. Strangelove among them. So detection stays at the size that was judged, `w1280`. The
  780px copies were scaled locally, not TMDB's own `w780` files.
- **YuNet in ncnn.** YuNet converted to ncnn's format (D3) gave the same largest-face eye point as OpenCV's YuNet,
  within 1% of the still, on all 139 stills.
- **The whole chain on Alpine.** On the server's base image, the converted YuNet and NanoDet-m ran through `ncnn.Net`,
  with our own decoding and box-merging in numpy and no OpenCV or model zoo. On all 139 stills it aimed from the same
  source as the test, within 1% of the still.
- **NanoDet's own release.** The NanoDet project publishes its own ncnn files for NanoDet-m (v0.3.0, the same in
  v0.4.0), which this work ships (D8). They differ from the tested files.
    - **The aim.** With the judged rule, the person fallback aimed 12 of the 139 stills differently: about the same on
      most, worse on Apocalypse Now (Willard's eyes in the fade) and Jaws (the shark boxed as a person).
    - **The cost.** Run whole on Alpine, they measured the same as the tested files, within 1 ms and 2 MB.
- **The rule to ship (2026-12-14).** D4's rule ran beside the judged rule over all 163 films: NanoDet's release, boxes
  clipped to the still, the 0.7 face floor, a 0.5 person floor and a person box taller than it is wide.
    - **What changed.** 11 stills changed what was aimed at or moved by more than 2% of the still: better on Creepshow
      and on Paprika, whose eyes are back; about the same on the other nine, Lost Highway's and Persona's wrong hits
      among them, which now keep today's place. Eight more moved by at most 1%. Apocalypse Now and Jaws keep today's
      place, as the tested files left them.
    - **Jurassic Park's false face** scores 0.81, above at least 14 real faces, Seven Samurai's (0.76) among them, so no
      face floor removes it alone.
    - **The Owner's judgement,** from a sheet of the 11: accepted, Jurassic Park's face included.
    - **The script's box mapping** differed from D3's for a person box starting above the padded image: it kept the
      padded height. Rerun with D3's exact mapping, no outcome changed.

**Cost** of each route on its own base image (`python:3.13-alpine3.24`, the server's today, and `python:3.13-slim`),
one thread, on a desktop CPU (the server's is slower and unmeasured):

| | ncnn on Alpine: YuNet and NanoDet-m | OpenCV on Debian slim: YuNet and NanoDet-Plus |
| --- | --- | --- |
| Faces, people per still (median) | 20 ms, 15 ms | 24 ms, 13 ms |
| Memory once loaded, peak | 40 MB, 187 MB | 90 MB, 207 MB |
| Packages added | about 125 MB, on a 48 MB base | about 260 MB, on a 122 MB base |
| What ran | the whole chain on 139 stills, decoded | faces, and NanoDet-Plus's network undecoded, on 30 |

Times vary with the machine's load: other runs of the ncnn route measured up to 29 ms and 20 ms. Memory doesn't. The
package sizes are the installed packages, without pip. `ncnn`, `numpy` and `pillow` publish builds for Alpine's C
library (musl) on x86-64 and ARM64; OpenCV doesn't.

**Limits of the test.** The frames were mock-ups, in light mode, at widths up to 1920px. The phone frame predates the
redesign's 124px phone poster. The films were mostly well-known and judged from thumbnails at 1280px, and animation was
sampled lightly. D4's added checks were judged later, on the stills they change (above).

**The test's files.** Its stills, rendered sheets, lists of films and saved results hold TMDB's content. They are kept
outside the repository until this draft's review ends, then deleted, with any script that lists films; the draft keeps
only its numbers. Its decoder code holds no TMDB content and is kept as the build's reference (D3).

## Alternatives

- **Keep today's fixed place.** Rejected: it cuts faces on the example films at desktop sizes.
- **Set points by hand.** Rejected for the catalog: a person can't set every film's point. Home's hero keeps its
  hand-set points (Scope Boundary).
- **A saliency crop in the page (smartcrop.js).** Tried on five films: better on Dr. Strangelove, worse on Seven
  Samurai and Everything Everywhere (it chose bodies over faces), mixed on Psycho, unchanged on Dune. Not enough alone.
  It is the one route here that uses no machine-learning model (D13).
- **A face model in the browser.** It adds a model and its runtime to the page weight, it runs on every view, and the
  crop moves once the model has run. TMDB's image server allows the read: it answers a cross-origin request with
  `access-control-allow-origin: *` (checked 2026-12-15). Rejected on first paint, the cost on every view and page
  weight.
- **Detection on the server, stored by the still's path** (chosen, D1). The server finds the subject once per still,
  keeps it while the record lasts (D7) and sends it with the film, so the crop is right on first paint whenever the
  read carries an aim (D6), and costs the browser nothing. It is stored by path because a film can be read with no
  `Movie` row (`MovieService.get_movie_by_id` updates a stored row but never creates one).
    - **Runtime.** ncnn on today's Alpine image (D2), or OpenCV on a Debian slim image. OpenCV publishes no build for
      Alpine's C library, so that route switches the backend's base image first, in all three stages of
      `backend/Dockerfile`, for no gain in speed or memory (the table above). It would save our own YuNet decoding and
      box-merging, but still needs NanoDet-Plus's decoding. A separate image only for detection adds a service and
      gains nothing once ncnn runs on Alpine.
    - **Face model.** YuNet (MIT), converted to ncnn (D3). The alternative is the RetinaFace model ncnn's model zoo
      ships (InsightFace's `mnet.25`), which aimed about the same and needs no conversion. InsightFace offers its
      trained models "for non-commercial research purposes only", and this is a deployed site, not research, so
      RetinaFace isn't used, not even as a fallback.

## Decisions

Each decision has an ADR disposition. "ADR-064" is the one new ADR this work delivers: aiming film stills at the faces
in them, found on the server. It replaces the fixed place both frames use today:

- **The band.** It supersedes in part the film page redesign's ADR-060, the band's default crop.
- **The large card.** It replaces the card's default place, the film cards' R28, which their PRD says holds until this
  work lands. If the cards' ADR "Lead Home's watchlist with the film's still" records that place, ADR-064 supersedes
  it in part too.

### Resolved

- **D1: detect on the server, store by path, reuse while the record lasts** (over the alternatives above). _ADR:_ new,
  ADR-064, which replaces both frames' default place (above).
- **D2: ncnn on the backend's current Alpine image** (Owner, 2026-12-11), over OpenCV on Debian slim and a separate
  detection image. The deciding factors are fit, not quality: no base-image switch, the only route run whole on that
  image, and about half the packages' size. The packages are `ncnn` (BSD-3), `numpy` and `pillow`. `ncnn` brings
  `requests`, `tqdm` and `portalocker` with it, for its model zoo's downloads. _ADR:_ covered by ADR-064.
- **D3: YuNet converted to ncnn** (Owner, 2026-12-11), with NanoDet-m (Apache 2.0, NanoDet's own ncnn release, D8)
  for people.
    - The converter (`pnnx`) runs once on a developer's machine, not in the image. It converts YuNet's 640×640 ONNX
      file. Each of its 12 reshape layers is then set to take any length, so the network runs on the whole 1280px still,
      padded to a multiple of 32.
    - **Faces.** YuNet runs on the whole 1280px still, padded at the right and bottom to a multiple of 32. A face's
      score is the square root of its class and object scores, and its eye point is the middle of its two eye
      landmarks.
    - **People.** NanoDet-m runs on the still resized to 640px on its long side, padded to a multiple of 32 split evenly
      on both sides, with the mean and scale values of ncnn's NanoDet example. Only COCO's person class is read, and
      each box comes from NanoDet's distance decoding at strides 8, 16 and 32.
    - **Inputs.** Both networks take the still in BGR channel order. YuNet's padding is zeros. NanoDet-m's padding is
      zeros added before its mean and scale are applied, with any odd pixel at the bottom or right.
    - **Decoding.** For YuNet, at strides 8, 16 and 32, a box's centre is its cell plus the predicted offset and its
      size the exponential of the predicted size, both times the stride, as in OpenCV's YuNet. For NanoDet-m, the four
      distances from each cell's centre (half a cell in) are the expectation of eight-bin distributions times the
      stride, and the 1,000 highest person scores at each stride are kept.
    - **Floors.** Candidates below the floors (faces 0.7, people 0.5, D4) are dropped before merging. Merging keeps the
      highest score first, so this picks as the test did, which dropped people below 0.45 before merging and below 0.5
      after, and it merges far fewer boxes.
    - **Merging.** For faces and for people apart, overlapping boxes are merged greedily: the highest score is kept,
      and any box overlapping it by more than 0.3 (intersection over union) is dropped.
    - **Mapping.** Both corners of each box are mapped back to the still, then boxes and eye points are clipped to it.
      Only then do D4's size and shape checks choose, so an aim always lies within the still and meets D7's
      constraints.
    - **Our own code.** About 70 lines of numpy, after OpenCV's YuNet decoding and ncnn's NanoDet example, whose ranking
      by the best score of any class this doesn't follow. The whole chain has run on the server's base image
      (Evidence). The test's decoder code, which holds no TMDB content, is kept with this work's notes outside the
      repository as the build's reference.
    - A problem with the conversion in the build stops it and returns to the Owner.
    - _ADR:_ covered by ADR-064.
- **D4: the rule** (Owner, 2026-12-14). The rule judged (Evidence), with NanoDet's own release (D8) and three
  changes, judged on all 163 films before the build:
    - **People.** A person floor of 0.5, up from 0.45, and a box taller than it is wide. Together they remove the wrong
      hits on Lost Highway and the shark the release files find on Jaws. Persona's wrong hit went with the switch to
      the release files. Paprika's went with the rule as a whole; the probes that isolate the checks ran on the 139
      Home films, which don't include it.
    - **Clipping.** Boxes and eye points are clipped to the still before the rule picks one (D3).
    - **Faces.** The floor stays at 0.7. Jurassic Park's false face scores above at least 14 real faces, so no floor
      removes it alone; the Owner accepted it.
    - **Settled now.** Against the rule judged, the rule changed what was aimed at, or moved the aim by more than 2% of
      the still, on 11 stills, and the Owner accepted them; eight more moved by at most 1%. The build tests
      the rule on plain numbers and a committed fixture (Unknowns); it runs no check over TMDB's stills.
    - _ADR:_ covered by ADR-064.
- **D5: store where the subject is in the still, not a crop offset.** A record holds the aim as fractions of the
  still's width and height, and the still's aspect ratio. Each frame works out its own crop from them.
    - `focusPoint` can't serve. It is a CSS `object-position`, an offset whose meaning depends on the frame's shape: the
      band crops top and bottom at nearly every width, while the large card crops the sides in windows below about
      478px.
    - The aspect ratio lets the page place the still before the image has loaded.
    - _ADR:_ covered by ADR-064.
- **D6: the frame's rule.**
    - **Placement.** The aim's eye line goes a third of the way down the frame and is centred across, clamped so the
      still covers the frame. On an axis the frame crops, the offset is
      `(aim × scaled size − target × frame size) ÷ (scaled size − frame size)`, clamped to 0–1. On the other axis, where
      the still fits exactly, it is 50%.
    - **Reach.** The eye line lands a third of the way down only where the frame leaves the still room to move that
      far. Elsewhere the clamp stops the still at its edge, the best any crop of that frame can do, and the eye line
      sits lower or higher. What a third clears (below) holds only where the eye line reaches it.
        - On a 390px phone the band's still can move 39px: Dr. Strangelove's eye line lands 59% down, in the fade, and
          Seven Samurai's 18% down.
        - Where the large card is narrower than the still's shape, in windows below about 478px, the still can't move
          up or down at all. The aim works only across, and Dr. Strangelove's eye line lands 66% down, behind the
          panel. Wider, the card crops top and bottom like the band.
    - **What a third clears.** The band's fade (from 55%), and its poster and back link, which cover only the corners.
      Where the band crops only top and bottom, as at every width the test used, a face at the still's left edge stays
      at the left and can sit under the back link on phones:
      Once Upon a Time in the West at 390px and 640px, 1 of the test's 140 aimed stills. That is accepted. On the large
      card, the panel for titles of one or two lines, whose top sits 44% to 62% of the way down at 1280px
      and 390px windows (the film cards' amendment of 2026-12-14). A longer title's panel can reach the eye line, and a
      subject at the card's lower left can sit behind the wide layout's panel, since that card can't move the still
      across.
    - **Fallback.** A still with no record, or with nothing found, keeps today's 50% across and 28% down.
    - **Timing.** When the read carries an aim, the placement is set before the still first paints, and it follows the
      frame as it resizes. How `HeroArtwork` measures the frame is the PRD's call.
    - **Reads without an aim** (Owner, 2026-12-15). A read can come back without an aim: before any detection of the
      still (on Home, until the nightly run or another route gets to it), after a lock wait, or after a failed
      download or decode. The frame then keeps today's place until a fresh read brings one. Home waits for its list's
      next fresh read (D10). The film page shows `movieDetailQuery`'s cached data while it refetches, so there the
      still can move once after it first paints. Both are accepted.
    - _ADR:_ covered by ADR-064.
- **D7: the record.** A new model in the `movie` app, beside `BlacklistedMovie`, keyed by the still's path, unique and
  at most 255 characters like `Movie.poster_path`.
    - **Fields.** The aim (two fractions, both empty when nothing was found), the still's aspect ratio, `created_at` and
      `updated_at`.
    - **Constraints.** Database constraints keep the two fractions both set or both empty and within 0–1, and the aspect
      ratio positive.
    - **What is stored.** "Nothing found" is stored, as an empty aim, so a still isn't searched on every view. A failed
      download or decode is not stored, so the next read tries again.
    - **Long paths.** A path longer than 255 characters, which an unsaved film's page can still carry, is skipped: no
      download, no record, today's place.
    - **Expiry.** TMDB's terms forbid caching information obtained from TMDB for more than six months, and the record's
      key is TMDB's path. So the nightly run deletes records more than four months old, before it refreshes the cards,
      and the still is detected again as D14's recovery says. That also clears records for paths TMDB no longer
      uses.
    - **Copies** (Owner, 2026-12-14). This work owns its live table. Copies of the database in backups and restores
      follow the project's backup retention, as stored film data does under ADR-026. That retention's gaps, a failed
      backup's local copy, a restore's copies and the backup that follows a restore, hold all stored TMDB data, not
      only these records, and are routed as separate work.
    - **What isn't kept.** No detector version is kept. If the rule changes, the records are cleared and the stills are
      detected again as they are needed.
    - **Migrations.** The `movie` app's migrations stay clear of the `core` migration the film cards add.
    - _ADR:_ covered by ADR-064.
- **D8: the model files.** YuNet's converted files (about 120 KB, MIT) and NanoDet-m's ncnn files (about 1.9 MB) are
  committed with their licences. They are loaded with `ncnn.Net` and decoded by our own code (D3).
    - **NanoDet-m** comes from NanoDet's own ncnn release: v0.4.0's `ncnn-nanodet-m.zip`, the same archive as v0.3.0's
      `nanodet_m_ncnn_model.zip`. The repository's owner published it as a release asset of the Apache 2.0 repository,
      whose README sets no separate terms for its models. So it is committed under that licence, with the release and
      the files' hashes. No licence names the files themselves; that is the reading.
    - **Not the tested files.** The test used the NanoDet-m files ncnn's model zoo downloads: a conversion of NanoDet's
      model, kept in an assets repository that carries no licence, so nothing grants their redistribution. D4's rule
      was judged with the release (Evidence).
    - **ncnn's model zoo** (`ncnn.model_zoo`) isn't used. On a missing or changed file, it downloads from a personal
      GitHub repository. It also writes lock files beside the weights, so it fails on a read-only folder (tested).
    - _ADR:_ covered by ADR-064.
- **D9: one detection at a time in the backend container.**
    - **The container.** It is capped at 640 MB (`mem_limit` in `docker-compose.prod.yml`). It runs two gunicorn
      workers with four threads each (`gunicorn.conf.py`), and the nightly `refresh_movie_cards` runs in it as a third
      process, through `compose exec`.
    - **Memory.** Each process loads the models on first use: about 40 MB with numpy and Pillow. All three can hold them
      at once, and a detection peaks about 150 MB above that.
    - **The lock.** A lock shared by every process in the container (a file lock) lets one detection run at a time. It
      covers the detection, not the download (D11).
    - **Waiting.** A read that can't take the lock within a short wait serves today's place and leaves the still for
      the next read. A save waits the same way, and so does the nightly run, which leaves the still for the next night
      (D14).
    - **Memory while waiting.** A waiting request holds only the downloaded file, within D11's 2 MB cap. Pillow decodes
      it to pixels only under the lock, so the eight request threads add at most 16 MB beside a detection, not decoded
      images. The test's largest 1280px still was 349 KB.
    - **Under the lock.** Whoever takes the lock looks the still's record up again and uses one stored while it waited.
      It stores its own result before releasing the lock, so two misses of the same still detect it once.
    - _ADR:_ covered by ADR-064.
- **D10: what carries the aim.**
    - `MovieDetailSchema` gains it, for the band.
    - `MovieListItemSchema` gains it, filled by `UserMovieDataService.get_library` from stored records, which Home's
      watchlist reads. That is a lookup by path, never a detection. Other list builders leave it empty.
    - `homeWatchlistQuery` stays fresh for five minutes (`staleTime` in `queryClient.ts`), so an aim found by another
      read or save reaches Home's card at its next fresh read of the list. That is accepted (D6, Reads without an
      aim).
    - Home's hero keeps `FeaturedMovieSchema.focus_point` unchanged.
    - _ADR:_ covered by ADR-064.
- **D11: detect on `w1280`, downloaded on its own.**
    - **The size.** The server downloads TMDB's 1280px still from `image.tmdb.org`, the size the Owner judged,
      whatever size each frame loads for display. Smaller stills changed the aim on 20 of 139 (Evidence).
    - **The download.** It is its own request, not `TMDBApiClient`, whose `__init__` sets the API's host and whose
      `prepare_headers` adds its credentials and JSON headers. It sends no credentials and has a time limit of a few
      seconds, a 2 MB size cap and Pillow's limit on image size. Tests replace it at its own client.
    - _ADR:_ covered by ADR-064.
- **D12: one work unit.** Assess-boundary-fit: stays one WU. The detection and its record show nothing without a frame
  to use them, and the frames have nothing to use without the detection. It is one concern carried from the server to
  the page. _ADR:_ `none`; it meets none of the five criteria.
- **D13: build on the reading that TMDB's machine-learning clauses don't reach this** (Owner, 2026-12-11 and
  2026-12-14).
    - **§ 1.C.** TMDB's API terms (last updated 2023-10-20) say, in the list "In addition, You must not:": "Use the TMDB
      APIs or TMDB Content in connection with, including for training, a machine learning (ML) or artificial
      intelligence (AI) based Application." § 1.A reserves the same use to TMDB.
    - **§ 2.A.** Among the commercial uses that need a separate agreement, it lists: "Training or validating a machine
      learning or artificial intelligence system (including large language models and Chatbots) using TMDB content,
      collecting data sets containing TMDB Content for such training or validation, or providing archived or cached
      data sets containing TMDB Content to another person or entity for such training or validation."
    - **The reading.** The clauses are aimed at AI products, and at training or validating AI systems on TMDB's
      content. This work uses a face detector to choose a web page's crop. The Owner, 2026-12-14: "our target is good
      web app UX, not training or validating AI or machine learning". The words read wider than that aim, so ADR-064
      quotes them and records the reading. The same question would face a model in the browser.
    - **The test's use of TMDB's stills.** It looked at where the crop lands in mock-ups of the frames. Its other runs
      on the stills, with no frame, compared detectors, model files, still sizes and selection rules, and timed
      networks (Evidence). The Owner's reading covers every run (2026-12-14): each served choosing and checking the
      detector this site ships for its crop. Nothing was trained or shared. The test's files that hold TMDB content are
      deleted when this draft's review ends; its decoder code holds none and is kept (D3).
    - **No more checks on TMDB's stills** (Owner, 2026-12-14). No test or comparison of the detector's results runs on
      them again: the build's detector tests use a public-domain photograph (Unknowns). The site's own detection runs
      on TMDB's stills, in production and on staging, as the feature does. Staging times it and measures its memory
      without checking what it finds, and the Success Signal looks at the built pages, as the test's layout review
      did.
    - **Caching.** The same § 1.C list forbids caching "for longer than 6 months, any information obtained through or
      from TMDB". ADR-026 keeps stored film data within it through the nightly refresh. A record holds TMDB's path, so
      records age out the same way (D7).
    - Writing to TMDB to confirm the reading is the Owner's option and doesn't hold the build.
    - _ADR:_ covered by ADR-064.
- **D14: detection runs in three places** (Owner, 2026-12-11), each making sure a still has a record before a frame
  needs it.
    - **The film page's read.** `MovieService.get_movie_by_id` detects on a miss before it replies, for any film, stored
      or not. The first view of a still no one has opened waits for the download and the detection: about 35 ms of
      detection on a desktop CPU, plus the download and the server's slower CPU, both unmeasured.
    - **A save that lists a film** (Owner, 2026-12-11 and 2026-12-14). After `UserMovieDataService.save` commits, and
      before it replies, it detects when the save left the film on the watchlist or in Next Up where it wasn't before
      and the film's still has no record.
        - **What it covers.** Keyed on the save's result, it covers adding a film and both ways of undoing a mark that
          restore a place (ADR-055): a second press that reverses a watchlist, Like, watched, rating or Favorites mark
          under ADR-055's conditions, the two minutes among them, and the toast's Undo, an ordinary save of the earlier
          values through `useUserMovieState`'s `saveMutationOptions`.
        - **When Home is aimed.** Where the film's row has its still's path, Home's large card is aimed as soon as the
          film is listed, unless the save's lock wait runs out or its download fails (D6, Reads without an aim). A
          film stored before the cards added the path gets it from its film page read, which also detects its still,
          or from the nightly refresh (the cards' R30); Home shows no still for it until then.
        - **What never detects.** A save that leaves both lists as they were, such as a log, a rating or a Like. Moving
          a film from the watchlist into Next Up joins a list, so it detects.
        - **The second press's window.** `MarkMemory.take`'s two-minute check runs inside the transaction, before any
          detection, so a detection can't push a press past its window.
    - **The nightly run.** `refresh_movie_cards` runs in four steps:
        1. It deletes expired records (D7), so neither a failing card refresh nor the stale-card report skips it. A
           failure in an earlier maintenance step still does; the four-month expiry leaves about two months for that.
        2. It refreshes the cards, as today.
        3. It detects for films on a watchlist or in Next Up whose still has no record, after the cards, so an image
           never delays a card; a film's page detects its own still when read. It waits for the lock as a read does
           (D9). It starts a detection only while the time left in its 20 minutes covers the download's time limit and
           a detection, so, like today's card loop, it can run past 20 minutes by at most one. It reports how many
           listed films' stills still lack a record.
        4. It reports stale cards last, as today. That report stops the nightly script when it fires.
    - **What it covers.** Listed films stored before this ships, stills whose path changed and records that aged out.
    - **Recovery.** A listed film's still with no record, never detected or expired, gets one from the first of: its
      film page read, a save that puts the film on a list it wasn't on, or a nightly run with time left at step 3.
    - **Scale** (Owner, 2026-12-14). Near ADR-043's estimate of about 5,000 cards a night, the cards can fill the 20
      minutes. Listed stills without a record then wait for recovery's other two routes, and the reported count shows
      it. That is accepted; nothing is reserved from the cards' time.
    - **Failure.** A failed download or detection never fails a page read, a save or the refresh. It is logged, and the
      frame keeps today's place.
    - **Dependency.** Saving and the nightly run read the film cards' `Movie.backdrop_path` (their R30), which
      `movie_card_fields` fills.
    - **Rejected:** detecting only in the nightly run, which would give every first view today's place.
    - _ADR:_ covered by ADR-064.
- **D15: Home's hand-set films take the detected aim on their film pages** (Owner, 2026-12-11). The 96 hand-set points
  are crop offsets for the hero's frame, so they can't be reused in the band as they are. Home's hero keeps them.
  _ADR:_ covered by ADR-064.
- **D16: no correcting a still by hand in this work** (Owner, 2026-12-11). The Owner judged the aim far better than
  today on average, with some stills he'd have aimed differently, and a hand-set aim for every film isn't possible. A
  later change could let the admin edit a record's aim, with a flag that keeps it, without changing what's stored.
  _ADR:_ `none`; a scope boundary that meets none of the criteria.
- **D17: built after the film cards merge** (Owner, 2026-12-11).
    - **What it builds on.** The merged `Movie.backdrop_path`, `MovieListItemSchema` and its builders, the large card
      (`LargeFilmCard`) and `HeroArtwork`'s `sources` input.
    - **The redesign.** Its band must be on `main` before this work aims it.
    - **Why not beside the cards.** Both would change `HeroArtwork`, `MovieListItemSchema` with `get_library`, and the
      generated `openapi.json` and `types/api.ts`. D14's save and nightly hooks read the `Movie.backdrop_path` the
      cards add to `movie_card_fields`, and the large card's aim needs the card itself, so both would wait for the
      cards' merge anyway.
    - _ADR:_ `none`; a build order, which meets none of the criteria.
- **D18: the privacy policy stays as it is** (Owner, 2026-12-11). Two sentences bear on this.
    - "Our server sends TMDB the text as you type it into a film search and when you submit a search. It sends nothing
      that identifies you." The server will also download stills. That sends nothing about anyone, like the film
      details it already fetches.
    - "To link your entries to the right film, the site also saves each film's details from TMDB (...)." An aim is
      computed here, not taken from TMDB, and says nothing about a user.
    - **No face data.** Faces are found, not recognized. Only one point per still is kept, with no face boxes and no
      identity.
    - **Packages.** Adding packages touches areas DEVELOPMENT-RULES lists for the policy. The PRD re-reads the texts
      at build against whatever the film cards, the redesign and the retried log's fix have merged by then.
    - _ADR:_ `none`; no published statement changes, so it meets none of the five criteria.

### Open

None.

### Next

Write the PRD from this draft.

## Unknowns and Assumptions

- **Memory beside the app.** The gunicorn workers' footprint in the 640 MB container hasn't been measured. D9 bounds
  detection to one at a time, but the workers' baseline, the nightly process's, three loaded copies of the models and
  one detection's peak still have to fit, with up to 16 MB of downloads waiting for the lock (D9). Staging measures a
  nightly detection beside two workers that have already loaded the models, before merge, and that headroom must
  cover the 16 MB. If it doesn't fit, the container's limit or D14 reopens. The droplet has 2 GB; the
  four services' limits add up to 1,216 MB.
- **Time on the server.** The droplet's single vCPU and the download from TMDB's image server set the first view's wait
  (D14). Both are measured on staging.
- **A test image.** The detector's own tests need a real face. They use a public-domain photograph committed as a
  fixture, since TMDB's stills can't be committed. The rule and the frame's placement are tested on plain numbers.
- **ncnn's types.** `ncnn` is a compiled module with no type files (no `.pyi` or `py.typed`), so its calls are untyped
  under the backend's strict Pyright settings. As for `allauth`, `environ` and the other untyped packages in
  `backend/stubs/`, a small stub types the calls used.
- **Image architecture.** ncnn publishes musl builds for x86-64 and ARM64. The droplet's architecture is assumed to be
  x86-64.

## Scope Boundary (Won't Do)

- Home's hero keeps its hand-set points and its `focus_point`.
- Posters, people's photos and any image the site shows whole are left as they are.
- No tool to correct a still by hand (D16).
- No browser-side detection or saliency crop.
- No tuning for animation beyond D4's checks; a cartoon with nothing found keeps today's place.
- No detector version. A rule change clears the records (D7).
- No change to database backups or restores; their retention of TMDB data is routed separately (D7).
- No change to the band's or the large card's layout, owned by the redesign and the film cards.

## Success Signal

On the built pages, signed in, in light and dark mode:

- **The band.** For the four example films, at 390px, 800px, 1280px and 1920px windows, the main face sits as high as
  the frame allows and clear of the poster and back link. That is above the fade from 800px up, and on a phone wherever
  the still has room: at 390px Dr. Strangelove's eye line stops 59% down, the still's limit. Mad Max shows the figure
  and the car.
- **First view.** A film no one has opened gets its aim on its first page view, unless the lock wait runs out or the
  download or decode fails.
- **The large card.** Home's large card places each still by D6's rule at every size: up and down where it crops top
  and bottom, and across where it crops the sides. Where the still can move far enough, the eye line sits a third of
  the way down, above the panel for titles of one or two lines. In windows below about 478px it can't move up or down,
  and a low face can sit behind the panel.
- **Fallback.** A still with nothing found looks as it does today.
- **Memory.** On staging, the backend stays at least 16 MB inside its 640 MB limit, room for the downloads waiting for
  the lock (D9), while a nightly detection runs beside two workers that have loaded the models.

## Size

Class `Heavy`, about 2,500 to 3,500 changed lines with tests, estimated from the parts and not measured:

| Part | Changed lines |
| --- | --- |
| The record with its expiry, and the detection service with its own image download and the lock | 700 to 900 |
| The decoders, box-merging and clipping, and D4's rule | 300 to 400 |
| Hooks into the page read, list saves and the nightly run, the schemas and the generated types | 400 to 550 |
| Packages, the image and the type stub for `ncnn` | 100 to 150 |
| `HeroArtwork`'s placement, used in the band and the large card, with unit and browser tests | 600 to 800 |
| ADR-064 and documents | 250 to 350 |

Not counted: about 500 lines of vendored files (the two network files and their licences; the weights are binary),
and the hashes the pinned requirement files gain, which are generated.
