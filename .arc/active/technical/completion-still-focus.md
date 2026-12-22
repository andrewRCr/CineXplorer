# Completion: Still Focus

**Completed**: 2026-12-22
**Branch**: technical/still-focus
**Category**: Technical
**Context**: Stop the film page's band and Home's large card cutting off the faces in films' stills, before launch.

## Summary

The server finds the main face in a film's still, or the tallest figure when it finds no face, and keeps where it is.
The film page's band and Home's large card then place the still with that point a third of the way down, as far as the
still has room to move. A still with nothing found keeps the crop it had. No film needs hand work, and Home's hero
keeps its hand-set points.

## Key Deliverables

- **The detection:** `backend/apps/movie/still_aim/` runs two small networks, YuNet for faces and NanoDet-m for people,
  through `ncnn` on one thread, with our own decoding and the rule that picks one point. The network files are committed
  with their sources, hashes and licences. The backend gains `ncnn`, `numpy` and `pillow`, and CI's image limit rises
  to 350 MB.
- **The record:** `StillAim` (migration `movie` `0002_still_aim`) holds each still's point and shape by its TMDB path,
  or that nothing was found. Four database constraints refuse a record no frame could use.
- **The download:** `TMDBImageClient` gets one still from TMDB's image host with no credentials and no redirects, within
  3 seconds, 2 MB and 1280 pixels a side.
- **One at a time:** a file lock lets one detection run in the container, across its processes and threads. Another
  waits a second at most, then leaves the still for a later call.
- **Where it runs:** on a film page's first view, after a save that puts a film on the watchlist or in Next Up, and in
  the nightly run for listed films still without a record. The nightly run first deletes records over four months old,
  inside TMDB's six-month limit. A failure anywhere never reaches the page or the save.
- **The API:** films carry `backdrop_aim`, on the film page and in the user's own lists, where it costs no extra query.
- **The placement:** `HeroArtwork` places an aimed still in CSS alone, before it first paints.
- **The film page's read limit:** 60 a minute for each account or address, which the privacy policy now names.
- **The browser spec:** `still-placement.spec.ts` reads a mark's painted place from a screenshot, in both frames, at six
  widths, before and after a resize.
- **Records:** ADR-064 accepted; ADR-060 and ADR-062 superseded in part; the technical overview, the strategies, the
  quick reference and the deploy guide describe the detection and the nightly run's four steps.

## Implementation Highlights

- `ncnn`'s own memory pools kept up to 280 MB in a process after a detection. Each run now has its own pools, emptied
  after it, and a process returns to about 50 MB.
- On staging, repeated detections beside two loaded web workers used at most 433 MB of the 624 MB allowed. A first view
  took about a second, of which the detection took 0.35 to 0.48 seconds, against 0.08 on a desktop CPU.
- A detection takes long enough on staging's one CPU that several first views at the same moment can't all be aimed.
  Of six opened at once, three ran out of their second's wait and kept the standard crop until a later view.
- `ncnn` reports failure by a returned status and raises nothing, so every call's status is checked. Otherwise a failed
  run would be stored as "nothing found".
- `requests` limits each read of a download, not their sum, so the client is built on `http.client` with one deadline
  over the name lookup, the connection, TLS, the headers and the body.
- NanoDet-m can't box a figure taller than 448px in its 640px input, and scores small figures poorly. A replacement for
  the tests' photograph has to allow for both.
- Maintenance keeps only the last 20 lines of a failed run, so the nightly totals are printed after the stills' log
  lines.

## Related Documentation

- Draft: `draft-still-focus.md`
- PRD: `prd-still-focus.md`
- Tasks: `tasks-still-focus.md`
- ADR-064: Aim Film Stills at the Faces in Them, Found on the Server

## Follow-Up Work

- Criteria 14 to 17, the band, the large card, a first view and the fallback with real films, are proven on staging after
  the merge (Task 4.3).
- CI's package audit exempts CVE-2026-137940, which has no fixed Pillow release: captured, to be removed with the update
  that fixes it.
- Accepted as a limit: a waiting detection can take the lock up to a retry, about 10 ms, past its second.
- A way to correct a still by hand is left out (PRD § 3).
