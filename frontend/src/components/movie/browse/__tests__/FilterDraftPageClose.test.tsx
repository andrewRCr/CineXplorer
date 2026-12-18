import { act, fireEvent, render, within } from "@tests/helpers/test-renderer";
import { expect, it, vi } from "vitest";
import RatingSelector from "../RatingSelector";
import YearSelector from "../YearSelector";

const cases = [
  {
    name: "year",
    applied: "2000",
    invalid: "20",
    valid: "2001",
    fields: (value: string, onChange: (draft: string) => void) => (
      <YearSelector
        minYear={value}
        maxYear={value}
        onMinYearChange={onChange}
        onMaxYearChange={onChange}
      />
    ),
  },
  {
    name: "rating",
    applied: "5",
    invalid: "11",
    valid: "6",
    fields: (value: string, onChange: (draft: string) => void) => (
      <RatingSelector
        minRating={value}
        maxRating={value}
        onMinRatingChange={onChange}
        onMaxRatingChange={onChange}
      />
    ),
  },
];

for (const { name, applied, invalid, valid, fields } of cases) {
  it.each([
    ["minimum", "invalid", 0, invalid],
    ["minimum", "valid", 0, valid],
    ["maximum", "invalid", 1, invalid],
    ["maximum", "valid", 1, valid],
  ] as const)(
    `discards a %s ${name} draft (%s) when the page closes the drawer`,
    (_bound, _validity, index, draft) => {
      vi.useFakeTimers();
      try {
        const onChange = vi.fn();
        const selector = fields(applied, onChange);
        const { container, rerender } = render(<div>{selector}</div>);
        const input = within(container).getAllByRole("spinbutton")[index];
        if (!input) throw new Error("Missing filter field");
        input.focus();
        fireEvent.change(input, { target: { value: draft } });
        expect(input).toHaveDisplayValue(draft);
        expect(onChange).not.toHaveBeenCalled();

        rerender(<div inert>{selector}</div>);
        // jsdom doesn't blur a focused input when its ancestor becomes inert
        fireEvent.blur(input, { relatedTarget: null });
        act(() => vi.advanceTimersByTime(500));

        expect(onChange).not.toHaveBeenCalled();
        expect(input).toHaveDisplayValue(applied);
      } finally {
        vi.useRealTimers();
      }
    },
  );
}
