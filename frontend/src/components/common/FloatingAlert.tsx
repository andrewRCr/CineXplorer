import { Alert, Box, Button, IconButton, VStack } from "@chakra-ui/react";
import { FiX } from "react-icons/fi";
import type { ReactNode } from "react";

/**
 * floating alert component
 *
 * thin wrapper around Chakra Alert for floating, dismissible alerts.
 * uses the Alert recipe for styling - this wrapper handles positioning,
 * dismiss button, and WCAG accessibility attributes.
 *
 * **placement:**
 * - in a form's card, above the form (sign-in, forgot password): the card's first child
 * - in `FloatingAlertContainer`: top-center over the page, without shifting its layout (registration)
 *
 * **use for:**
 * - auth errors requiring user action
 * - notices the visitor arrives with or must act on (account created, email verified, signed out)
 * - messages requiring user acknowledgment before proceeding
 *
 * **pattern:**
 * - dismissible via close button (optional) or auto-clears on user action
 * - WCAG compliant: `role="alert"`, `aria-live="assertive"` for errors. other statuses carry no live role: pass the
 *   notice's text to `announce` (`@/lib/announcer`), which screen readers hear through the app's `LiveAnnouncer`
 * - uses Alert recipe (no inline style overrides)
 *
 * **do NOT use for:**
 * - ephemeral success feedback (use toasts - auto-dismiss)
 * - inline validation errors (use Field.ErrorText)
 *
 *
 * @example
 * ```tsx
 * // In a form's card, above the form, with announce(notice) called as it shows
 * {notice && (
 *   <Box w="full" mb={6}>
 *     <FloatingAlert status="success" onDismiss={() => setNotice(null)}>
 *       {notice}
 *     </FloatingAlert>
 *   </Box>
 * )}
 *
 * // Floating top-center over the page
 * <FloatingAlertContainer>
 *   <FloatingAlert status="error" onDismiss={() => setError("")}>
 *     That username is taken.
 *   </FloatingAlert>
 * </FloatingAlertContainer>
 * ```
 */

type AlertStatus = "error" | "success" | "warning" | "info";

interface FloatingAlertAction {
  label: string;
  onClick: () => void;
  /** the action is running: its button says it's disabled and keeps focus, and `onClick` ignores another press */
  pending?: boolean;
}

interface FloatingAlertProps {
  /** alert status - determines styling and ARIA attributes */
  status: AlertStatus;
  /** alert content */
  children: ReactNode;
  /** callback when dismiss button clicked. if omitted, no dismiss button shown. */
  onDismiss?: () => void;
  /** optional action button (e.g., "Resend" for email verification) */
  action?: FloatingAlertAction;
  /** container width - defaults to 480px (matches login form) */
  width?: string;
}

/**
 * container for floating alerts - positions alerts top-center, above form content
 *
 * @param width - container width, defaults to 480px (matches the auth forms)
 */
export const FloatingAlertContainer = ({
  children,
  width,
}: {
  children: ReactNode;
  width?: string;
}) => {
  return (
    <Box
      position="absolute"
      top="4"
      left="50%"
      transform="translateX(-50%)"
      w={width ?? "480px"}
      zIndex={2}
    >
      <VStack gap={3} align="stretch">
        {children}
      </VStack>
    </Box>
  );
};

/**
 * individual alert - place it in a form's card or inside FloatingAlertContainer
 */
export const FloatingAlert = ({
  status,
  children,
  onDismiss,
  action,
}: Omit<FloatingAlertProps, "width">) => {
  // error alerts get assertive ARIA for screen readers; other alerts are announced through the app's live region
  const isError = status === "error";

  return (
    <Alert.Root
      status={status}
      boxShadow="lg"
      position="relative"
      {...(isError && {
        role: "alert",
        "aria-live": "assertive",
      })}
    >
      {onDismiss && (
        <IconButton
          size="sm"
          variant="ghost"
          aria-label="Dismiss"
          onClick={onDismiss}
          position="absolute"
          top={2}
          right={2}
        >
          <FiX size={16} />
        </IconButton>
      )}
      <Alert.Indicator />
      <Box flex="1" pr={onDismiss ? 8 : 0}>
        <Alert.Description>{children}</Alert.Description>
        {action && (
          <Box mt={2}>
            <Button
              size="sm"
              variant="outline"
              aria-disabled={action.pending || undefined}
              onClick={action.onClick}
              borderColor="border-strong-02"
              _hover={{ borderColor: "primary" }}
              _active={{ borderColor: "primary" }}
            >
              {action.label}
            </Button>
          </Box>
        )}
      </Box>
    </Alert.Root>
  );
};
