import { Alert, Box, Button, IconButton } from "@chakra-ui/react";
import { FiX } from "react-icons/fi";
import { useEffect, type ReactNode } from "react";
import { pressArea } from "@/theme/touch-target";

/**
 * floating alert component
 *
 * thin wrapper around Chakra Alert for floating, dismissible alerts.
 * uses the Alert recipe for styling - this wrapper handles the dismiss button,
 * the action and WCAG accessibility attributes.
 *
 * **placement:** in a form's card, above the form (sign-in, registration, forgot password): the card's first child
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
 * - comes into view as it shows, since the button that brought it can be a scroll below. clear the old alert as a form
 *   is sent again, so that the same refusal shows, and is announced, afresh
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
 * ```
 */

// a press area reaches 24px from its button's center, so at small text the message keeps further off than its usual
// room: beside the dismiss button, and above the action
const besideDismiss = "max({spacing.8}, calc(24px + {spacing.2.5}))";
const underMessage = "max({spacing.2}, calc(24px - {sizes.4.5}))";

/** in a small window or at large text, the form's button can be a scroll below the alert it brings */
const bringIntoView = (alert: HTMLDivElement | null) => {
  if (!alert) return;
  const barFoot = parseFloat(getComputedStyle(alert).scrollMarginTop) || 0;
  if (alert.getBoundingClientRect().top < barFoot)
    alert.scrollIntoView({ block: "start" });
};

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
}

export const FloatingAlert = ({
  status,
  children,
  onDismiss,
  action,
}: FloatingAlertProps) => {
  // error alerts get assertive ARIA for screen readers; other alerts are announced through the app's live region
  const isError = status === "error";

  // typing clears an error, and the field being typed in may have scrolled out of view as the alert came in
  useEffect(
    () => () => {
      if (document.activeElement instanceof HTMLInputElement)
        document.activeElement.scrollIntoView({ block: "nearest" });
    },
    [],
  );

  return (
    <Alert.Root
      ref={bringIntoView}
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
          css={pressArea()}
        >
          <FiX size={16} />
        </IconButton>
      )}
      <Alert.Indicator />
      {/* the column keeps to its width beside the dismiss button: the message breaks where it must, and the action's
          words wrap */}
      <Box flex="1" minW="0" pr={onDismiss ? besideDismiss : 0}>
        <Alert.Description overflowWrap="anywhere">
          {children}
        </Alert.Description>
        {action && (
          <Box mt={underMessage}>
            <Button
              css={pressArea()}
              size="sm"
              variant="outline"
              h="auto"
              minH="9"
              py="1"
              whiteSpace="normal"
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
