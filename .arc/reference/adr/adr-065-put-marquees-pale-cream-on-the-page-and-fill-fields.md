# ADR-065: Put Marquee's Pale Cream on the Page and Fill Fields

## Status

Accepted (2026-12-14)

Superseded in part by ADR-079 (the fills and borders of the genre boxes and certification chips).

Supersedes ADR-041 in part: Marquee's light layers put the lighter tone on the page again.

## Context

Marquee's light mode put its deep cream (`#F2E8CE`) on the page and panels and its pale cream (`#FBF6E9`) on cards and
raised surfaces. The four adapted palettes do the opposite: the page is their lightest surface and `layer-01` is
tinted (ADR-008). Beside them Marquee read as inverted. The navigation bar, Explore's filter bar and dialogs, all
`layer-01`, looked lighter than the page they sit on, as if cut out of it rather than raised from it.

Fields were see-through in every palette and mode. A field took the color of whatever it sat on and was marked only
by its border, so in a light dialog or filter bar it read as an outline drawn on the panel rather than a place to
type. Of the fields visitors use, 30 sit on `layer-01`, three on the page, the genre checkboxes on a `layer-02`
pop-up, and the unranked list-position field in a pop-up.

IBM Carbon fills its fields with a token one step above the surface they sit on: `field-01` on the page, `field-02` on
`layer-01`, `field-03` on `layer-02`, each with the color of the layer of the same number. In light mode, where
Carbon's layers alternate, that gives a field the other tone of its surface's pair; in dark mode, a field one step
lighter than its surface.

The alternatives:

- **Keep Marquee's order and fill only the fields:** fields stand out, but the panels still read as cut out.
- **Swap Marquee's two creams (chosen):** the page and `layer-02` take the pale cream, `layer-01` and `layer-03` the deep
  cream, as in the adapted palettes. All checked contrast pairs still pass.
- **Fill dark fields too, keeping their borders:** against a fill one step lighter, `border-strong-01` falls to
  2.30:1 in Carbon's dark mode, 2.44:1 in Pajamas' and 2.69:1 in Primer's, and Explore's active-filter text in
  Primer's dark mode to 4.23:1.
- **Fill dark fields and pair each with a stronger border:** the borders pass, but focus, which turns a field's border
  `tertiary`, then changes it less: in Marquee's dark mode the change falls from 2.84:1 to 1.85:1, in Pajamas' from
  1.86:1 to 1.24:1. The active-filter text still falls.
- **Keep dark fields see-through (chosen):** dark mode's fields already stand apart from their surfaces by their
  borders, and they keep the look and contrast they have.
- **Mix the hover tint into the fill:** a hovered field keeps its fill, but the darker mix takes light borders below
  3:1, such as Pajamas' page sort select from 3.19:1 to 2.72:1.

## Decision

We will put Marquee's pale cream on the page and `layer-02` and its deep cream on `layer-01` and `layer-03`, in the
same alternating order as the adapted palettes. The page's color before the app paints moves with it, and with it
the hash of the inline script that paints it, which the production server's policy lists (ADR-058).

We will add `field-01`, `field-02`, `field-03` and `field-popover` to the theme, named for the surface a field sits
on: `field-01` the page, `field-02` `layer-01`, `field-03` `layer-02`, and `field-popover` a pop-up. In light mode
each fills a field with the layer one step above that surface: `field-01` to `field-03` equal `layer-01` to
`layer-03`, and `field-popover` is `layer-01` where the palette's pop-up uses the page color, otherwise `layer-03`.
In dark mode fields stay see-through: `field-01` to `field-03` equal the surface each sits on, and `field-popover` the
page color the unranked list-position field already had.

Text inputs, text areas, select triggers, combobox inputs and empty checkboxes fill with `field-02` by default; fields
on the page take `field-01`, the genre pop-up's checkboxes `field-03`, and the unranked list-position field
`field-popover`. The search box fills its outer form, and Explore's certification chips fill whole when unselected.

Borders, hover and focus keep their look. A field's border follows the layer-aware border levels, as before. A field
that has a hover replaces its fill with the `tertiary` tint over its surface, and raises its border a level where it
did before; the genre trigger and the empty genre boxes keep theirs. The browse and sort selects, which set their own
resting border, also set their hover and open borders, since their own border overrides the recipe's, and keyboard
focus keeps its `tertiary` border under the pointer. A checked genre keeps its fill under the pointer. A focused or
disabled field keeps its fill. Checked boxes, switches, the ranked list-position fields over posters and the star
rating don't change.

## Consequences

### Positive

- Marquee's light mode matches the other palettes: panels read as raised from the page.
- In light mode a field stands apart from its surface in every palette; dark mode looks as it did.
- The contrast checks hold field text to 4.5:1 on every fill, and placeholders on the fills that carry them and
  Explore's active-filter text on `field-02`, in all five palettes and both modes. They hold the field border to 3:1
  on every fill in light mode, and in dark mode on every fill but `field-03`, where the empty genre boxes keep the
  border they had: 2.30:1 in Carbon, 2.44:1 in Pajamas and 2.69:1 in Primer. Hovered states aren't checked.
- Components name what a field sits on, and each palette and mode supplies the color.

### Negative

- Returning visitors with a stored deep-cream background see it briefly before the app paints the pale cream.
- Light and dark mode follow different field rules, so a new field must be checked in both.
- A new field must choose its fill by its surface: on the page it needs `field-01`, since in light mode the default
  `field-02` is the page's own color.
- In light mode a hovered field drops its fill for the tint over its surface, so a hover changes its tone more than
  it did.
