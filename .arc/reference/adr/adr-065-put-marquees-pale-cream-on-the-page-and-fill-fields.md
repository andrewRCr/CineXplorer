# ADR-065: Put Marquee's Pale Cream on the Page and Fill Fields

## Status

Accepted (2026-12-14)

Supersedes ADR-041 in part: Marquee's light layers put the lighter tone on the page again.

## Context

Marquee's light mode put its deep cream (`#F2E8CE`) on the page and panels and its pale cream (`#FBF6E9`) on cards and
raised surfaces. The four adapted palettes do the opposite: the page is their lightest surface and `layer-01` is
tinted (ADR-008). Beside them Marquee read as inverted. The navigation bar, Explore's filter bar and dialogs, all
`layer-01`, looked lighter than the page they sit on, as if cut out of it rather than raised from it.

Fields were transparent in every palette and mode. A field took the color of whatever it sat on and was marked only
by its border, so in a dialog or the filter bar it read as an outline drawn on the panel rather than a place to type.
Of the fields visitors use, 30 sit on `layer-01`, three on the page, the genre checkboxes on a `layer-02` pop-up, and
the unranked list-position field in a pop-up.

IBM Carbon fills its fields with a token one step above the surface they sit on: `field-01` on the page, `field-02` on
`layer-01`, `field-03` on `layer-02`, each with the color of the layer of the same number, and pairs each field with
the strong border of its own level. In light mode, where Carbon's layers alternate, that gives a field the other tone
of its surface's pair; in dark mode, a field one step lighter than its surface.

The alternatives:

- **Keep Marquee's order and fill only the fields:** fields stand out, but the panels still read as cut out.
- **Swap Marquee's two creams (chosen):** the page and `layer-02` take the pale cream, `layer-01` and `layer-03` the deep
  cream, as in the adapted palettes. All checked contrast pairs still pass.
- **Fill fields in light mode only:** leaves dark mode's fields drawn on their panels, under a second rule.
- **Keep today's field borders:** they pass 3:1 against the surface outside the field, but against the new fill
  `border-strong-01` falls to 2.30:1 on `field-02` in Carbon's dark mode, 2.44:1 in Pajamas' and 2.69:1 in Primer's.

## Decision

We will put Marquee's pale cream on the page and `layer-02` and its deep cream on `layer-01` and `layer-03`, in the
same alternating order as the adapted palettes. The page's color before the app paints moves with it.

We will add `field-01`, `field-02` and `field-03` to the theme, equal in every palette and mode to that palette's
`layer-01`, `layer-02` and `layer-03`, and `field-popover` for fields in pop-ups: `layer-01` where the palette's pop-up
uses the page color, otherwise `layer-03`. A field fills with the token one step above the surface it sits on. Text
inputs, text areas, select triggers, combobox inputs and empty checkboxes fill with `field-02` by default; fields on the
page take `field-01`, the genre pop-up's checkboxes `field-03`, and the unranked list-position field `field-popover`.
The search box fills its outer form, and Explore's certification chips fill whole when unselected.

Each field takes the strong border of its own level: `border-strong-02` on `field-02`, `border-strong-03` on `field-03`
and `field-popover`, and one level stronger on hover. In light mode every strong border level shares one color, so
light borders don't change; in dark mode a field's border is one step stronger than before.

Hover keeps the `tertiary` tint, now mixed over the fill. Focus keeps its `tertiary` border, and a focused or disabled
field keeps its fill. Checked boxes, switches, the ranked list-position fields over posters and the star rating don't
change. `field-03` holds only checkboxes, which carry no placeholder.

## Consequences

### Positive

- Marquee's light mode matches the other palettes: panels read as raised from the page.
- A field stands apart from its surface in every palette and both modes, under one rule.
- Field text, placeholders and borders are checked against each fill: text and placeholders at 4.5:1, borders at 3:1,
  in all five palettes and both modes.
- Components name what a field sits on, and each palette supplies the color.

### Negative

- Returning visitors with a stored deep-cream background see it briefly before the app paints the pale cream.
- Dark mode's field borders are a step brighter than other borders on the same surface.
- A new field must choose its fill by its surface: on the page it needs `field-01`, since in light mode the default
  `field-02` is the page's own color.
- `field-03` would put Primer's dark placeholder at 3.73:1, so a text field on a `layer-02` surface needs its own
  check first.
