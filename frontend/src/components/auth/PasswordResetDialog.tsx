import { useState, type SubmitEvent } from "react";
import {
  VStack,
  Text,
  HStack,
  Button,
  Spinner,
  Dialog,
  CloseButton,
} from "@chakra-ui/react";
import { DialogFrame } from "@/components/core/DialogFrame";
import { isPasswordTooShort, PASSWORD_TOO_SHORT } from "@/constants/password";
import { useFirstErrorFocus } from "@/hooks/auth/useFirstErrorFocus";
import { PasswordRefusedError } from "@/services/authService";
import { pressArea } from "@/theme/touch-target";
import { FormField } from "./FormField";

/**
 * PasswordResetDialog
 *
 * modal dialog for completing password reset flow. shown when user navigates to
 * `/login?reset=KEY` from the password reset email link.
 *
 * states:
 * - form: shows password input form, again with the reasons when the server refuses the password
 * - submitting: shows spinner while API call in progress
 * - success: shows confirmation and prompts signed-out visitors to log in
 * - error: shows error message with guidance.
 */

export type ResetState = "form" | "submitting" | "success" | "error" | null;

interface PasswordResetDialogProps {
  /** password reset key from URL */
  resetKey: string | null;
  isSignedIn: boolean;
  /** handles a successful reset while the dialog shows its success message */
  onSuccess: (autoLoggedIn: boolean) => void;
  /** handler for dialog dismiss */
  onDismiss: () => void;
  /** function to submit the password reset */
  onSubmit: (
    key: string,
    password: string,
  ) => Promise<{ success: boolean; autoLoggedIn: boolean }>;
}

export const PasswordResetDialog = ({
  resetKey,
  isSignedIn,
  onSuccess,
  onDismiss,
  onSubmit,
}: PasswordResetDialogProps) => {
  const [submissionState, setResetState] = useState<ResetState>(null);
  const resetState = resetKey ? (submissionState ?? "form") : submissionState;
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [confirmError, setConfirmError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [attempts, setAttempts] = useState(0);
  const form = useFirstErrorFocus(attempts);

  const validateForm = (): boolean => {
    let valid = true;

    if (!password) {
      setPasswordError("Password is required");
      valid = false;
    } else if (isPasswordTooShort(password)) {
      setPasswordError(PASSWORD_TOO_SHORT);
      valid = false;
    } else {
      setPasswordError("");
    }

    if (!confirmPassword) {
      setConfirmError("Please confirm your password");
      valid = false;
    } else if (password !== confirmPassword) {
      setConfirmError("Passwords do not match");
      valid = false;
    } else {
      setConfirmError("");
    }

    return valid;
  };

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (!resetKey) return;
    if (!validateForm()) {
      setAttempts((count) => count + 1);
      return;
    }

    setResetState("submitting");
    setSubmitError("");

    try {
      const result = await onSubmit(resetKey, password);
      if (result.success) {
        setResetState("success");
        onSuccess(result.autoLoggedIn);
      }
    } catch (error) {
      if (error instanceof PasswordRefusedError) {
        setPasswordError(error.message);
        // the form comes back with focus in the refused password, which its reasons describe
        setResetState("form");
        return;
      }
      setResetState("error");
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Password reset failed. Please try again.",
      );
    }
  };

  const handleDismiss = () => {
    // reset form state
    setPassword("");
    setConfirmPassword("");
    setPasswordError("");
    setConfirmError("");
    setSubmitError("");
    setResetState(null);
    onDismiss();
  };

  return (
    <Dialog.Root
      open={resetKey !== null}
      onOpenChange={(details) => {
        if (!details.open) {
          handleDismiss();
        }
      }}
      closeOnInteractOutside={false}
      placement="top"
    >
      <DialogFrame maxW="400px" wideTop={24}>
        <Dialog.Header>
          <Dialog.Title>
            {resetState === "error" ? "Reset failed" : "Set new password"}
          </Dialog.Title>
        </Dialog.Header>
        <Dialog.Body pb={6}>
          {resetState === "form" && (
            <form
              ref={form}
              onSubmit={(event) => void handleSubmit(event)}
              noValidate
            >
              <VStack gap={4} align="stretch">
                <Text color="on-muted">Enter your new password below.</Text>
                <FormField
                  name="password"
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  error={passwordError}
                  touched={!!passwordError}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError("");
                    setSubmitError("");
                  }}
                  autoFocus
                />
                <FormField
                  name="confirmPassword"
                  label="Confirm password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  error={confirmError}
                  touched={!!confirmError}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setConfirmError("");
                    setSubmitError("");
                  }}
                />
                {submitError && (
                  <Text color="destructive" fontSize="sm">
                    {submitError}
                  </Text>
                )}
                <Button
                  variant="solid"
                  bg="primary"
                  color="on-primary"
                  _hover={{ bg: "primary-hover" }}
                  _active={{ bg: "primary-active" }}
                  type="submit"
                  w="full"
                  size="lg"
                  // at small text its press reaches further up, and keeps clear of the message under the field
                  mt="max(0px, calc(24px - {spacing.6}))"
                  css={pressArea()}
                >
                  Reset password
                </Button>
              </VStack>
            </form>
          )}
          {resetState === "submitting" && (
            <HStack justify="center" gap={3} py={4}>
              <Spinner size="md" color="tertiary" />
              <Text>Resetting your password...</Text>
            </HStack>
          )}
          {resetState === "success" && (
            <VStack gap={3} py={2}>
              <Text color="success" textAlign="center" fontWeight="medium">
                Password reset successfully!
              </Text>
              {!isSignedIn && (
                <Text fontSize="sm" color="on-muted" textAlign="center">
                  You can now sign in with your new password.
                </Text>
              )}
            </VStack>
          )}
          {resetState === "error" && (
            <VStack gap={3}>
              <Text color="destructive" textAlign="center">
                {submitError}
              </Text>
              <Text fontSize="sm" color="on-muted" textAlign="center">
                You can request a new password reset link if needed.
              </Text>
            </VStack>
          )}
        </Dialog.Body>
        {/* show footer with dismiss option for form/error states */}
        {(resetState === "form" || resetState === "error") && (
          <Dialog.Footer>
            <Dialog.ActionTrigger asChild>
              <Button variant="ghost" size="sm" css={pressArea()}>
                Cancel
              </Button>
            </Dialog.ActionTrigger>
          </Dialog.Footer>
        )}
        {/* close button for error state */}
        {resetState === "error" && (
          <Dialog.CloseTrigger asChild>
            <CloseButton
              size="sm"
              position="absolute"
              top={2}
              right={2}
              css={pressArea()}
            />
          </Dialog.CloseTrigger>
        )}
      </DialogFrame>
    </Dialog.Root>
  );
};
