import { expect, it } from "vitest";
import { render, screen } from "@tests/helpers/test-renderer";
import userEvent from "@testing-library/user-event";
import ExpandableSearchInput from "@/components/common/ExpandableSearchInput";

const ignoreChange = () => {};

it("collapses search on source changes without losing its draft or reopening on return", async () => {
  const user = userEvent.setup();
  const props = {
    query: "",
    onQueryChange: ignoreChange,
    pageSource: "popular",
  };
  const view = render(<ExpandableSearchInput {...props} />);
  await user.click(screen.getByRole("button", { name: "Open search" }));
  await user.type(screen.getByRole("textbox", { name: "" }), "draft");
  view.rerender(<ExpandableSearchInput {...props} pageSource="top-rated" />);
  expect(
    screen.getByRole("button", { name: "Open search" }),
  ).toBeInTheDocument();
  view.rerender(<ExpandableSearchInput {...props} />);
  expect(
    screen.getByRole("button", { name: "Open search" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Open search" }));
  expect(screen.getByRole("textbox")).toHaveValue("draft");
});
