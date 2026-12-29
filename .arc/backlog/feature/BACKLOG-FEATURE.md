# Feature Backlog

**Purpose:** Organized collection of feature ideas that will become work units.

**Structure:** Use domain-based sections. When scope is defined, graduate to:

- `plan-{name}.md` (planning/analysis phase)
- `prd-{name}.md` (ready for task generation, delete plan file)

Then **delete** the item from this file (no strikethrough clutter).

**This file contains ONLY non-atomic ideas** - a simple one-off is an errand: it runs now or waits in the personal
inbox until it runs.

---

## User Authentication & Profiles

- **Username Requirement Evaluation** - Consider whether username should remain required on registration. Current state:
username required, users can login with username OR email. Context: App positioned as "Letterboxd without the fluff"
(movie discovery minus heavy social/content creep), but stretch goal is forward-compatibility with minimal social
features (follows, shared lists) if scope expands later. Options analyzed: (A) Keep required (current) - forward-compatible
with social; (B) Make optional with email prefix auto-generation - REJECTED (privacy exposure, collision handling);
(C) Make optional with display name/UUID fallback - simpler UX but migration pain if social added. Recommendation: Keep
current approach - migration from email-primary to username-primary would force existing users to pick usernames.
Related: first_name/last_name fields exist but aren't on registration form (decluttering decision). Priority: LOW
(current approach works, this is a "nice to revisit" consideration)

## Discovery & Search

- **Search Results Filtering** - Add year/rating filters to search results page. Backend `search_movies()` already
supports `year_min`, `year_max`, `rating_min`, `rating_max` parameters - frontend just doesn't expose them yet.
Implementation notes: Create frontend `SearchParams` type (parallel to `BrowseParams`) for consistency with
`SearchServiceParams` backend type. Could reuse existing filter components from browse. Priority: MEDIUM (improves
search UX, backend support already exists)

- **Global Search Expansion** - Explore adding people and keywords to the navbar's film suggestions after launch.
Compare a film and people toggle with a combined result list. Include keywords only if they support a clear search
task. Priority: LOW.

- **Browse-Level Quick Movie Finder** - Consider re-adding a movie-specific search/finder to the browse bar IF global
search becomes multi-entity. Letterboxd has "Find a film" (typeahead → direct to detail) alongside their global
search. Only makes sense if global search serves different purpose (multi-entity). If global search stays movie-only,
this would be redundant. The `ExpandableSearchInput` component (preserved in components/common/) could be reused.
Evaluate alongside Global Search Expansion decision. Priority: LOW (dependent on Global Search direction)

- **Consider full-screen search on phones** - Compare the in-place top-bar field with a full-screen search sheet
that puts the field above its suggestions. Preserve the current keyboard, touch and pointer behavior described in
ADR-053. First agree which layout gives the field and the results enough room on a phone.

- **Show a film's title and image when its link is shared** - The server sends the same static entry page for every
film address. After launch, consider serving film-specific preview tags in the initial HTML for clients that read
the metadata before JavaScript runs. Read the film from the cache, escape film text and keep the existing
content-security-policy script hashes valid.

## Notifications & Alerts

<!-- Feature ideas for user notifications, email, push -->

## User Movie Data

- **"For You" Recommendations Page** - Personalized movie recommendations using metadata-based recommendation engine.
Algorithms: genre matching, director/actor preferences, rating similarity. Display with explanations
("Because you liked X"). Requires substantial user rating data to be effective. Leverage TMDB keywords for
improved matching. Priority: HIGH (core value proposition of app)

## Unsorted

<!-- Temporary holding area - sort into sections at the drain -->
