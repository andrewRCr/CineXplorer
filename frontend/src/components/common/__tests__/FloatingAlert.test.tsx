import { expect, it, vi } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import {
  styleSystem,
  expectResolvedColor,
  resolveTokenColor,
} from "@tests/helpers/theme-styles";
import { FloatingAlert } from "@/components/common/FloatingAlert";

it("uses the raised strong border for an action in dark mode", () => {
  render(
    <div className="dark">
      <FloatingAlert
        status="info"
        action={{ label: "Resend", onClick: () => {} }}
      >
        Check your email
      </FloatingAlert>
    </div>,
    { system: styleSystem },
  );
  const button = screen.getByRole("button", { name: "Resend" });
  const raised = resolveTokenColor(
    button,
    "border-color",
    "var(--chakra-colors-border-strong-02)",
  );
  const neutral = resolveTokenColor(
    button,
    "border-color",
    "var(--chakra-colors-button-outline)",
  );
  expect(raised).not.toBe(neutral);
  expectResolvedColor(
    button,
    "border-color",
    "var(--chakra-colors-border-strong-02)",
  );
});

it("comes into view as it arrives, and brings back the field being typed in as it goes", () => {
  const reveal = vi.spyOn(Element.prototype, "scrollIntoView");
  const form = (message?: string) => (
    <>
      {message && <FloatingAlert status="error">{message}</FloatingAlert>}
      <input aria-label="Password" />
    </>
  );
  const { rerender } = render(form("Too common."));
  const alert = screen.getByRole("alert");
  const field = screen.getByLabelText("Password");
  expect(reveal.mock.contexts).toEqual([alert]);
  expect(reveal).toHaveBeenLastCalledWith({ block: "nearest" });

  field.focus();
  rerender(form("Only digits."));
  expect(reveal.mock.contexts).toEqual([alert]);
  rerender(form());
  expect(reveal.mock.contexts).toEqual([alert, field]);
  expect(reveal).toHaveBeenLastCalledWith({ block: "nearest" });
  reveal.mockRestore();
});
