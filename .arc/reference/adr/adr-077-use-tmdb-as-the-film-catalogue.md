# ADR-077: Use TMDB as the Film Catalogue

## Status

Accepted (2026-12-29)

## Context

Film lists on staging answered in 0.2–0.5 seconds on December 22, 2026. The expected speed gain from a local
browse catalogue was too small to justify copying TMDB's catalogue, keeping the copy current under the
refresh constraints in [ADR-026](adr-026-store-tmdb-card-data-locally.md), and operating a separate search.
[ADR-018](adr-018-remove-runtime-filtering-parameter.md) considered building a
local cache gradually as the application pulled films from TMDB.

## Decision

Query TMDB for catalogue lists, search results, and film details on demand. Keep saved film card data
and caches for individual reads where they serve an existing feature.

## Consequences

Catalogue requests depend on TMDB's availability and the results its API provides. CineXplorer owns the
filtering and paging of the results it shows, and can read the stored film cards behind personal lists
without a catalogue import or a separate catalogue search.
