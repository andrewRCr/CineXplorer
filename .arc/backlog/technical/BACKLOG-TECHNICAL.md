# Technical Backlog

**Purpose:** Organized collection of technical improvement ideas that will become work units.

**Structure:** Use domain-based sections. When scope is defined, graduate to:

- `plan-{name}.md` (planning/analysis phase)
- `prd-{name}.md` (ready for task generation, delete plan file)

Then **delete** the item from this file (no strikethrough clutter).

**This file contains ONLY non-atomic ideas** - a simple one-off is an errand: it runs now or waits in the personal
inbox until it runs.

---

## Backend Architecture

- **Dependency Injection Framework Evaluation** - Consider adopting a DI framework (e.g., python-dependency-injector,
punq, or injector) to replace manual service factory patterns. Current state: Centralized mock path constants reduce
string duplication but coupling remains. Benefits: Eliminate remaining mock path strings entirely, simplify test setup
with automatic mock injection, enable easier service swapping for testing. Trade-offs: Added complexity, learning curve.
Evaluate when: Adding new service layers, significant test infrastructure work, or when mock paths exceed 20+ constants.
See Task 6.3.e (`tasks-service-layer-modernization.md`) for context on current centralized approach.

## Frontend Architecture

- **Give sign-in alerts room in narrow columns** - At 23px and 24px default browser text and widths of 320px and
340px, the alert on the Sign in and Register pages can leave about 40px for its text. An unverified sign-in message
took 24 lines at 320px and 24px. At 21px and above, the resend action crossed the alert edge in 22 of 429 sampled
sizes, by up to 49px. After launch, compare a layout that puts the message and action across the full alert width
beneath the icon and close button.

## Infrastructure & DevOps

- **Observability & Runtime Guardrails** - Extend logging foundations with metrics/tracing
(e.g., Prometheus/OpenTelemetry) and basic alerting targets. Select error-reporting tool (Sentry/Rollbar) and define
shared instrumentation patterns so frontend ties into same pipeline.

## Testing & Quality

- **Make keyboard focus on fields easier to see** - The border-only pattern in ADR-015 changes from
`border-strong-01` to `tertiary`. Earlier measurements were about 1.4–1.5:1 in light mode and 2.84:1 in Marquee,
2.13:1 in Carbon, 1.86:1 in Pajamas and 2.10:1 in Primer in dark mode. Compare a thicker border, an outside ring and
palette-specific focus colors against the 3:1 contrast change in WCAG 2.2 Focus Appearance (AAA). Test all five
palettes in light and dark mode and update ADR-015 if the pattern changes. Check select hover borders too. In light
mode, the border against the hovered fill on `layer-01` measured 2.69:1 in Carbon, 2.72:1 in Pajamas and
2.90:1 in Primer. Carbon measured 2.95:1 on `layer-02`.

- **Support 32px default browser text** - After launch, remeasure all pages at 32px using the same layout and
interaction checks used up to 24px. Earlier readings found a score below its card, a hover bar wider than a 138px
poster, clipping of Home's Next Up label and large-card title, and an estimated 504px height for a 255-character
title in a 320×460 viewport. The place badge and touch menu overlapped on a 138px card. The Library's Last watched
date took about 147px on a 138px card and its footer exceeded the grid's 28px allowance. Verify which cases still
occur, fix them and widen the supported range in the decision record.

- **Python Protocol Classes for Type Abstraction** - Consider using Python Protocol classes for structural typing when
pattern appears across 3+ places. Current verdict: 4 documented type ignores in test infrastructure cheaper than
Protocol overhead. Revisit if: adding multiple HTTP client implementations, implementing repository pattern
abstractions, building plugin/extension systems, or supporting multiple OAuth providers in headless implementation.
See `strategy-type-safety.md` for threshold criteria.

## Performance & Optimization

<!-- Technical ideas for performance improvements, caching, optimization -->

## Security & Privacy

- **Security & Compliance Hygiene** - Document how dependency advisories are triaged, where local and production
credentials are managed and rotated, and the first steps for responding to an incident. Dependabot checks for updates
monthly, and CI audits backend dependencies with pip-audit.

- **Authentication Security Alert Thresholds** - Implement automatic alerting when N reuse attempts occur for blacklisted
tokens within time window (potential credential theft). Current: Individual WARNING logs with forensic data.
Future: Redis-based counter with sliding window, integrate with monitoring dashboards and incident response workflows.
See tasks-incidental-security-updates.md Task 4.3.3 for context.

## Developer Experience

- **Tidy public project documentation** - Review what a reader encounters in `.arc/`, including the introduction,
roadmap, backlogs, decision records and archive. A December 2026 inventory counted 286 files, including 141 archived
files. Identify what needs a clearer route, a correction or removal before sizing the work. Align the guidance on
where user-facing work belongs with how the folders are used, and summarize archived decisions in the project's own
words. Schedule the pass after the document migration if it lands first, or alongside the launch README review once
the required launch work is covered.

- **Documentation & Onboarding** - Reconcile the launch Quick Start and architecture guide with the shipped stack
and verification commands. Explain the moves from Django REST Framework to Django Ninja and from custom account
handling to django-allauth, with a diagram where it clarifies how requests flow.

- **Portfolio Storytelling & Metrics** - Record before/after metrics for each modernization phase (type errors,
coverage, response times) to highlight measurable improvements in case study write-up. Outline final retrospective
section for portfolio site or README summarizing modernization lessons learned and next opportunities.

## Unsorted

<!-- Temporary holding area - sort into sections at the drain -->
