import { expect, it } from "vitest";
import { render, screen, waitFor } from "@tests/helpers/test-renderer";
import { FormField } from "@/components/auth/FormField";

it("describes an invalid input with its visible validation error", async () => {
  render(
    <FormField
      name="email"
      label="Email address"
      type="email"
      value="invalid-email"
      error="Enter a valid email address"
      touched
      onChange={() => undefined}
    />,
  );
  const input = screen.getByRole("textbox", { name: "Email address" });
  expect(input).toBeInvalid();
  expect(screen.getByText("Enter a valid email address")).toBeVisible();
  await waitFor(() =>
    expect(input).toHaveAccessibleDescription("Enter a valid email address"),
  );
});

it("is described by its error already as it takes focus", () => {
  const described: boolean[] = [];
  render(
    <div
      onFocus={({ target }) =>
        described.push(
          target.getAttribute("aria-describedby") ===
            screen.getByText("Too common.").id,
        )
      }
    >
      <FormField
        name="password"
        label="New password"
        type="password"
        value="short"
        error="Too common."
        touched
        onChange={() => undefined}
        autoFocus
      />
    </div>,
  );
  expect(described).toEqual([true]);
});

it.each(["username", "email"])(
  "keeps a phone from capitalizing, correcting or spell-checking a field that holds the %s",
  (holds) => {
    render(
      <FormField
        name="account"
        label="Account"
        value=""
        autoComplete={holds}
        onChange={() => undefined}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Account" });
    expect(input).toHaveAttribute("autocomplete", holds);
    expect(input).toHaveAttribute("autocapitalize", "none");
    expect(input).toHaveAttribute("autocorrect", "off");
    expect(input).toHaveAttribute("spellcheck", "false");
  },
);

it("leaves a field that holds no account name to the browser's own typing help", () => {
  render(
    <FormField name="note" label="Note" value="" onChange={() => undefined} />,
  );
  const input = screen.getByRole("textbox", { name: "Note" });
  for (const hint of ["autocapitalize", "autocorrect", "spellcheck"])
    expect(input).not.toHaveAttribute(hint);
});
