import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@tests/helpers/test-renderer";
import { LiveAnnouncer } from "@/components/core/LiveAnnouncer";
import { PasswordRefusedError } from "@/services/authService";
import { PasswordResetDialog } from "../PasswordResetDialog";

async function openDialog() {
  const onSubmit = vi
    .fn<(key: string, password: string) => Promise<never>>()
    .mockReturnValue(new Promise(() => {}));
  render(
    <>
      <PasswordResetDialog
        resetKey="a-key"
        isSignedIn={false}
        onSuccess={() => undefined}
        onDismiss={() => undefined}
        onSubmit={onSubmit}
      />
      <LiveAnnouncer />
    </>,
  );
  const password = await screen.findByLabelText("New password");
  await waitFor(() => expect(password).toHaveFocus());
  return {
    onSubmit,
    user: userEvent.setup(),
    password,
    confirm: screen.getByLabelText("Confirm password"),
    submit: screen.getByRole("button", { name: "Reset password" }),
  };
}

it("sends the new password when Enter is pressed in a field", async () => {
  const { onSubmit, user, password, confirm } = await openDialog();
  await user.type(password, "Fresh-pass-42");
  await user.type(confirm, "Fresh-pass-42{Enter}");
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("a-key", "Fresh-pass-42");
});

it.each([
  ["", "", "New password", "Password is required"],
  ["short", "", "New password", "Password must be at least 8 characters"],
  ["Fresh-pass-42", "", "Confirm password", "Please confirm your password"],
  ["Fresh-pass-42", "Other-42", "Confirm password", "Passwords do not match"],
])(
  "leads to the first field to put right (%j, then %j)",
  async (first, second, label, error) => {
    const { onSubmit, user, password, confirm, submit } = await openDialog();
    if (first) await user.type(password, first);
    if (second) await user.type(confirm, second);
    await user.click(submit);
    const field = screen.getByLabelText(label);
    await waitFor(() => expect(field).toHaveFocus());
    expect(field).toHaveAccessibleDescription(error);
    expect(onSubmit).not.toHaveBeenCalled();
  },
);

it("has the error read out again each time the form is sent from the field that has it", async () => {
  const { user, password, confirm } = await openDialog();
  const heard = () => screen.getByRole("status", { hidden: true });
  await user.type(password, "Fresh-pass-42");
  await user.type(confirm, "Other-42{Enter}");
  await waitFor(() =>
    expect(heard()).toHaveTextContent("Passwords do not match"),
  );
  await user.keyboard("{Enter}");
  await waitFor(() => expect(heard()).toBeEmptyDOMElement());
  await waitFor(() =>
    expect(heard()).toHaveTextContent("Passwords do not match"),
  );
  expect(confirm).toHaveFocus();
});

it("gives a refused password's reasons once, with the field that takes focus", async () => {
  const { onSubmit, user, password, confirm } = await openDialog();
  onSubmit.mockRejectedValue(new PasswordRefusedError("Too common."));
  await user.type(password, "12345678");
  await user.type(confirm, "12345678{Enter}");
  const again = await screen.findByLabelText("New password");
  await waitFor(() => expect(again).toHaveFocus());
  expect(again).toHaveAccessibleDescription("Too common.");
  // longer than the live region waits before it speaks
  await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
  expect(screen.getByRole("status", { hidden: true })).toBeEmptyDOMElement();
});

it("announces a reset that can't be finished", async () => {
  const { onSubmit, user, password, confirm } = await openDialog();
  onSubmit.mockRejectedValue(new Error("The link has expired."));
  await user.type(password, "Fresh-pass-42");
  await user.type(confirm, "Fresh-pass-42{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The link has expired.",
  );
});
