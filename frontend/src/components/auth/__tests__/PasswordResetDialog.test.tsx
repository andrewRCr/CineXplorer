import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@tests/helpers/test-renderer";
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
    </>,
  );
  const password = await screen.findByLabelText("New password");
  await waitFor(() => expect(password).toHaveFocus());
  return {
    onSubmit,
    user: userEvent.setup(),
    password,
    confirm: screen.getByLabelText("Confirm password"),
  };
}

it("sends the new password when Enter is pressed in a field", async () => {
  const { onSubmit, user, password, confirm } = await openDialog();
  await user.type(password, "Fresh-pass-42");
  await user.type(confirm, "Fresh-pass-42{Enter}");
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("a-key", "Fresh-pass-42");
});
