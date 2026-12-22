"use client";

import {
  Toaster as ChakraToaster,
  Portal,
  Spinner,
  Stack,
  Toast,
  type ToasterProps,
  createToaster,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import {
  noticeBottom,
  useBackToTopShown,
  useNoticeObstacle,
} from "@/components/core/noticePlacement";
import { bottomBarId } from "@/components/layout/shell/useShell";

/**
 * toast status types for styling and duration configuration
 */
type ToastType = "success" | "error" | "warning" | "info" | "loading";

/**
 * default duration for each toast status, in milliseconds:
 * - success: 4 seconds (quick confirmation)
 * - info: 5 seconds (time to read)
 * - warning: 6 seconds (needs attention)
 * - error: 8 seconds (critical, needs action)
 * - loading: persists until dismissed programmatically
 */
const statusDurations: Record<ToastType, number | undefined> = {
  success: 4000,
  info: 5000,
  warning: 6000,
  error: 8000,
  loading: undefined, // persists until dismissed
};

// toast options type (matches Chakra's toast options)
type ToastOptions = {
  id?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  duration?: number;
  closable?: boolean;
  action?: { label: string; onClick: () => void };
  [key: string]: unknown;
};

/**
 * wraps a Chakra toaster with policy-based duration defaults.
 * call sites get policy compliance by default, with override capability.
 *
 * usage:
 *   toaster.success({ title: "Saved" })           // Uses 4s default
 *   toaster.success({ title: "Saved", duration: 6000 })  // Override to 6s
 */
function wrapWithDurationDefaults(baseToaster: typeof rawToaster) {
  const withDefaults = (type: ToastType) => (options: ToastOptions) => {
    const defaultDuration = statusDurations[type];
    return baseToaster[type]({
      ...options,
      // use explicit duration if provided, otherwise use policy default
      duration: options.duration ?? defaultDuration,
    });
  };

  return {
    // preserve all base toaster functionality
    ...baseToaster,
    // override status methods with duration-aware versions
    success: withDefaults("success"),
    error: withDefaults("error"),
    warning: withDefaults("warning"),
    info: withDefaults("info"),
    loading: withDefaults("loading"),
  };
}

// create raw toasters (internal use only)
const rawToaster = createToaster({
  placement: "bottom-end",
  pauseOnPageIdle: true,
});

const rawPriorityToaster = createToaster({
  placement: "top-end",
  pauseOnPageIdle: true,
});

/**
 * default toaster - bottom-right positioning for routine feedback.
 * use for: save confirmations, background updates, non-critical notifications.
 * duration defaults applied per status type (see statusDurations).
 */
export const toaster = wrapWithDurationDefaults(rawToaster);

/**
 * priority toaster - top-right positioning for important notifications.
 * use for: confirmations a visitor would miss after an auth flow moves them (a password reset that signs them in),
 * critical confirmations. notices on the sign-in page itself are alerts in its card.
 * duration defaults applied per status type (see statusDurations).
 */
export const priorityToaster = wrapWithDurationDefaults(rawPriorityToaster);

/**
 * status-based styling for toasts using semantic tokens.
 * uses solid layer background with colored left accent for readability over content.
 * unlike inline alerts (10% opacity), toasts overlay UI and need higher contrast.
 */
const statusStyles: Record<
  ToastType,
  { accentColor: string; titleColor: string }
> = {
  success: { accentColor: "success", titleColor: "success" },
  error: { accentColor: "destructive", titleColor: "destructive" },
  warning: { accentColor: "warning", titleColor: "warning" },
  info: { accentColor: "info", titleColor: "info" },
  loading: { accentColor: "info", titleColor: "info" },
};

/**
 * shared toast renderer for consistent styling across both toaster instances
 */
const renderToast = (toast: {
  type?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: { label: string; onClick?: () => void };
  closable?: boolean;
}) => {
  const status = (toast.type as ToastType) || "info";
  const styles = statusStyles[status];

  return (
    <Toast.Root
      width={{ md: "sm" }}
      bg="layer-03"
      borderWidth="1px"
      borderColor="border-subtle-01"
      borderLeftWidth="4px"
      borderLeftColor={styles.accentColor}
      borderRadius="md"
      boxShadow="shadow-md"
      p="4"
      gap="3"
    >
      {toast.type === "loading" ? (
        <Spinner size="sm" color={styles.titleColor} />
      ) : (
        <Toast.Indicator color={styles.titleColor} />
      )}
      <Stack gap="1" flex="1" maxWidth="100%">
        {toast.title && (
          <Toast.Title
            fontWeight="semibold"
            fontSize="sm"
            color={styles.titleColor}
          >
            {toast.title}
          </Toast.Title>
        )}
        {toast.description && (
          <Toast.Description fontSize="sm" color="foreground">
            {toast.description}
          </Toast.Description>
        )}
      </Stack>
      {toast.action && (
        <Toast.ActionTrigger
          color="tertiary"
          fontWeight="medium"
          fontSize="sm"
          _hover={{ color: "tertiary-hover" }}
        >
          {toast.action.label}
        </Toast.ActionTrigger>
      )}
      {toast.closable && (
        <Toast.CloseTrigger
          color="on-muted"
          p="1"
          borderRadius="sm"
          _hover={{ bg: "layer-hover-02", color: "foreground" }}
        />
      )}
    </Toast.Root>
  );
};

/**
 * layout-aware offsets for toaster positioning.
 * uses CSS calc with layout tokens so toasts don't overlap the navbar, or the footer's place in a wide window and the
 * floating bar in a narrow one.
 */
const topOffset =
  "calc(var(--chakra-sizes-layout-navbar) + var(--chakra-spacing-4))";
const bottomOffset =
  "calc(var(--chakra-sizes-layout-footer) + var(--chakra-spacing-4))";

/** the gap a narrow window's notices keep from the floating bar, or from back to top above it, in pixels */
const narrowGap = 12;
const aboveBottomBar = `calc(var(--chakra-sizes-layout-bottom-bar-clearance) + ${narrowGap}px)`;
const aboveBackToTop = `calc(var(--chakra-sizes-layout-bottom-bar-clearance) + ${2 * narrowGap}px + var(--chakra-sizes-12))`;

/** the top edge of the floating bar in the window, or null where there is none */
function bottomBarTop() {
  const bar = document.getElementById(bottomBarId);
  return bar?.getClientRects().length ? bar.getBoundingClientRect().top : null;
}

/** a length token's value in pixels, given in px or rem */
function tokenPixels(name: string) {
  const style = getComputedStyle(document.documentElement);
  const value = style.getPropertyValue(name).trim();
  const size = parseFloat(value) || 0;
  return value.endsWith("rem") ? size * parseFloat(style.fontSize) : size;
}

/**
 * the toaster as it is built: Chakra declares it without a ref, but it forwards one to the toasts' group, which the
 * default toaster measures
 */
const GroupToaster = ChakraToaster as React.ForwardRefExoticComponent<
  ToasterProps & React.RefAttributes<HTMLDivElement>
>;

/** the stacked height of the toasts showing in a toaster's group, which lays them out by position, not by flow */
function useToastsHeight(group: HTMLElement | null) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!group) return;
    const measure = () => {
      const toasts = Array.from(group.children, (toast) =>
        toast instanceof HTMLElement ? toast.offsetHeight : 0,
      ).filter((toastHeight) => toastHeight > 0);
      const gap = parseFloat(getComputedStyle(group).getPropertyValue("--gap"));
      setHeight(
        toasts.reduce((sum, toastHeight) => sum + toastHeight, 0) +
          (gap || 0) * Math.max(toasts.length - 1, 0),
      );
    };
    measure();
    // a toast's arrival, departure and measured height all rewrite the group's children or style
    const changed = new MutationObserver(measure);
    changed.observe(group, {
      childList: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    return () => changed.disconnect();
  }, [group]);
  return height;
}

/**
 * default Toaster - renders bottom-right toasts.
 * positioned above the footer's place, or a narrow window's floating bar, using layout tokens.
 * include this in your app layout.
 */
export const Toaster = () => {
  const obstacle = useNoticeObstacle();
  const backToTopShown = useBackToTopShown();
  const [group, setGroup] = useState<HTMLDivElement | null>(null);
  const toasts = useToastsHeight(group);
  // beside an open pop-up, toasts take the place that covers least of it, and of the bars unless the pop-up already
  // holds the page
  const besidePopUp = (popUp: NonNullable<typeof obstacle>) => {
    const pill = bottomBarTop();
    return `${noticeBottom(popUp, {
      bar: tokenPixels("--chakra-sizes-layout-navbar"),
      pill,
      foot:
        pill === null
          ? tokenPixels("--chakra-sizes-layout-footer") +
            tokenPixels("--chakra-spacing-4")
          : popUp.window - pill + narrowGap,
      gap: tokenPixels("--chakra-spacing-4"),
      notices: toasts,
    })}px`;
  };
  return (
    <Portal>
      <GroupToaster
        ref={setGroup}
        toaster={rawToaster}
        insetInline={{ mdDown: "4" }}
        css={{
          "--usual-bottom": {
            base: backToTopShown ? aboveBackToTop : aboveBottomBar,
            lg: bottomOffset,
          },
        }}
        // override the default bottom: 0
        style={{
          bottom: obstacle ? besidePopUp(obstacle) : "var(--usual-bottom)",
          top: "auto",
        }}
      >
        {renderToast}
      </GroupToaster>
    </Portal>
  );
};

/**
 * priority Toaster - renders top-right toasts.
 * positioned below navbar using layout token.
 * include this in your app layout alongside the default Toaster.
 */
export const PriorityToaster = () => {
  return (
    <Portal>
      <ChakraToaster
        toaster={rawPriorityToaster}
        insetInline={{ mdDown: "4" }}
        // override default top: 0 to account for navbar height
        style={{ top: topOffset, bottom: "auto" }}
      >
        {renderToast}
      </ChakraToaster>
    </Portal>
  );
};
