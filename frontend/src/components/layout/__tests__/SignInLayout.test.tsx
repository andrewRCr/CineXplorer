import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { mockAuthSearch } from "@/__tests__/App.search.fixtures";
import { setupAppTest, startAt } from "@tests/helpers/app-test";

setupAppTest();

it.each(["/lo%67in", "/regis%74er", "/forgot%2Dpassword"])(
  "resets navbar search when leaving the encoded auth route %s",
  async (path) => {
    mockAuthSearch();
    const user = userEvent.setup();
    startAt(path);
    await screen.findByRole("textbox", {
      name: path.startsWith("/lo")
        ? "Username or Email Address"
        : "Email Address",
    });
    const field = screen.getByRole("combobox", { name: "Search films" });
    await user.type(field, "al");
    await user.click(
      await screen.findByRole("option", { name: 'Search for "al"' }),
    );
    await screen.findByRole("heading", {
      level: 1,
      name: 'Search Results for "al"',
    });
    expect(screen.getByRole("combobox", { name: "Search films" })).toHaveValue(
      "",
    );
  },
);
