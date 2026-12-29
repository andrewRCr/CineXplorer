# ADR-064: Aim Film Stills at the Faces in Them, Found on the Server

## Status

Accepted (2026-12-22); Superseded in part by ADR-081 (the limit of 60 film page reads a minute, and looking for faces
only where a frame is about to need them)

## Context

The film page's band and Home's large card each crop a film's still to a wide, short frame. Both place it 50% across
and 28% down ([ADR-060](adr-060-lay-out-the-film-page-around-a-still-a-credit-line-and-people-rows.md) and
[ADR-062](adr-062-lead-homes-watchlist-with-the-films-still.md)). On some films, Dr. Strangelove and Seven Samurai
among them, that place cuts a face or leaves it in the band's fade. A better crop needs to know where each still's
subject is.

This decision supersedes both in part: ADR-060's default crop for the band, and ADR-062's 50% and 28% for the large
card. The rest of each stands.

The backend runs on Alpine in a container limited to 640 MB, on a server with one CPU: two web workers, with a nightly
job beside them. Anyone can open any film's page signed out, including a film the site has never stored. TMDB's terms
limit how long its content may be cached and how it may be used with machine learning.

### Alternatives considered

- **Where the point comes from.** Points set by hand, as Home's opening films have, can't cover every film. A saliency
  crop in the page (smartcrop.js) chose bodies over faces on some films. A face model in the browser adds a model and
  its runtime to the page, runs on every view and moves the crop after the still has painted.
- **What runs the networks.** OpenCV publishes no build for Alpine's C library, so it would move the backend to a
  larger base image, with packages about twice the size. A separate detection service adds a container to the server
  and gains nothing once the packages run on Alpine.
- **Which networks.** RetinaFace, from ncnn's own model zoo, aimed about as well, but InsightFace offers its trained
  models "for non-commercial research purposes only". The NanoDet-m files that zoo downloads are kept in a repository
  with no licence.
- **Which size to detect on.** Stills scaled to 780px are smaller to download, but changed what was aimed at, or moved
  the aim by more than 5%, on 20 of 139 stills.
- **When to detect.** Detecting only at night leaves every film's first view with the old crop. Detecting in a list
  read could cost one page many downloads.
- **What to store.** A crop offset suits one frame's shape, and the two frames crop different axes.
- **How to place it.** Measuring the frame in a script places the still after layout, and again on each resize.

## Decision

We will find the subject of each film's still on the server, store where it is, and place the still by it in both
frames.

**One record per still.** `StillAim` holds the subject's place as fractions of the still's width and height, with the
still's aspect ratio, keyed by the still's TMDB path. A still where nothing is found gets a record with no aim, so it
isn't searched again. A failed download or detection stores nothing, so a later attempt tries again.

**Two small networks through `ncnn`,** on the backend's current image: YuNet for faces and NanoDet-m for people. The
aim is the point between the eyes of the largest face. With no face, it is near the top of a confident person's box, if
the box is taller than it is wide. Both run on TMDB's 1280px still, `w1280`, whatever size a frame loads. The networks'
files are committed with their sources, hashes and licences, and our own code decodes their output.

**Detection happens where a frame is about to need it:** on a film page's first read, after a save that puts a film on
the watchlist or in Next Up, and in the nightly run for listed films still without a record. Library and watchlist
reads only look records up. Home keeps its watchlist for five minutes, so a new aim reaches the large card at the
list's next fresh read. No failure in finding an aim reaches a page, a save or the card refresh.

**One detection runs at a time in the container,** under a file lock that covers decoding the image and running the
networks, since a detection's memory peaks well above what a process keeps. A request waits at most a second for the
lock, and a download may take at most three. The download goes only to TMDB's image host, with a size limit and no
redirects.

**The browser places the still in CSS alone.** The subject goes a third of the way down the frame and halfway across,
clamped so the still always covers the frame. The rule is written in container units, so it holds before the image
loads and as the frame resizes. A still with no aim keeps 50% across and 28% down. Home's opening hero keeps its
hand-set points, which suit only that frame, so the same films take the detected aim on their own pages and the large
card.

**Records last four months.** The nightly run deletes older ones, and the still is detected again when it is next
needed.

### TMDB's terms

[TMDB's API terms](https://www.themoviedb.org/api-terms-of-use), last updated 2023-10-20, bear on this in three places:

- § 1.C, among what a developer must not do: "Use the TMDB APIs or TMDB Content in connection with, including for
  training, a machine learning (ML) or artificial intelligence (AI) based Application." § 1.A reserves the same use to
  TMDB.
- § 2.A, among the commercial uses that need a separate agreement: "Training or validating a machine learning or
  artificial intelligence system (including large language models and Chatbots) using TMDB content, collecting data
  sets containing TMDB Content for such training or validation, or providing archived or cached data sets containing
  TMDB Content to another person or entity for such training or validation."
- § 1.C also forbids caching "for longer than 6 months, any information obtained through or from TMDB".

We read the first two as aimed at AI products, and at training or validating AI systems on TMDB's content. This site
uses a face detector to choose where a web page crops an image. It trains nothing, and shares no stills or data drawn
from them. The words are wider than that reading, so it is recorded here as a judgment rather than a certainty. The
same question would face a detector running in the browser. The third is why records, which hold TMDB's path, expire.

The detector was compared and tuned on TMDB's stills before it was chosen. No further checks of its results run on
them: its tests use a public-domain photograph.

### The networks' licences

YuNet is published under the MIT licence with its files. NanoDet-m comes from a release archive of NanoDet's Apache 2.0
repository, whose README sets no separate terms for its models, so we take the files to fall under the repository's
licence. No licence names the files themselves.

## Consequences

### Positive

- Of eight films compared in every frame, six are aimed better than the fixed place, one about the same and one worse,
  with nothing for a person to set.
- The still is placed when it first paints, with no script and no movement as it loads.
- One stored point serves both frames, and any later one, whatever their shape.
- No face is recognized and no box is kept: a record is one point on one still.

### Negative

- The first view of a film's page waits for a download and a detection, at most about four seconds before the detection
  itself. Film page reads are limited to 60 a minute for each account or address, since each can now cost that.
- The packages add about 125 MB to the backend's image, and each process that has detected keeps about 40 MB more for
  the networks and their libraries. In the production image, two such workers and a third process detecting peak at 423
  MB of the container's 640.
- About one still in eleven has nothing found, animation is hit and miss, and a false face can win. There is no way to
  correct a still by hand.
- A frame can move a still only as far as its crop allows. On a narrow phone some faces stay low in the band, or behind
  the large card's panel.
- Two faces far apart can't both fit a short band, so the larger wins.

### Risks

- TMDB could read its terms more widely. Removing the detection would return both frames to the fixed place, with
  nothing else depending on it.
- On nights when the card refresh fills its 20 minutes, missing records wait for a film page view or a save. The run
  reports how many listed stills are left without one.
- Rolling back to a version without the nightly delete must reverse the table's migration first, or old records outlive
  their four months.
