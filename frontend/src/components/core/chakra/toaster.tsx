"use client";

import {
  Box,
  Toaster as ChakraToaster,
  Flex,
  Portal,
  Spinner,
  Toast,
  type ToasterProps,
  createToaster,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import {
  noticeBottom,
  useNoticeReaches,
  useBackToTopShown,
  useNoticeObstacle,
} from "@/components/core/noticePlacement";
import { bottomBarTop } from "@/components/layout/shell/bottomBarPlace";
import { pressArea } from "@/theme/touch-target";
import { tokenPixels } from "@/utilities/tokenPixels";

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
  /** `name` is what a screen reader calls the button, where its label needs more said */
  action?: { label: string; name?: string; onClick: () => void };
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
// `max` would hold the newest back until another leaves, where here the oldest leave to make it room
const rawToaster = createToaster({
  placement: "bottom-end",
  max: Infinity,
  pauseOnPageIdle: true,
});

const rawPriorityToaster = createToaster({
  placement: "top-end",
  max: Infinity,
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

// a press area reaches 24px from its button's center, so at small text the button under the text and the close button
// each keep further from it than their usual gap
const aboveAction = "max({spacing.2}, calc(24px - {sizes.4}))";
const besideClose = "max(0px, calc(12px - {spacing.3}))";

/**
 * shared toast renderer for consistent styling across both toaster instances
 */
const renderToast = (toast: {
  id?: string;
  type?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: { label: string; name?: string; onClick?: () => void };
  closable?: boolean;
}) => {
  const status = (toast.type as ToastType) || "info";
  const styles = statusStyles[status];
  // "Undo" is short enough to share a line with the text; a longer button always stands under it
  const mayStandBeside = toast.action?.label === "Undo";

  return (
    <Toast.Root
      data-toast={toast.id}
      // the window less the margins, where it has less than the recipe's most
      width={{ base: "full", md: "sm" }}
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
      {/* the button drops under the text where it would leave it less than its basis */}
      <Flex
        flex="1"
        minW="0"
        wrap="wrap"
        align="center"
        columnGap="3"
        rowGap={aboveAction}
      >
        {/* the title and the description run on as one line of text */}
        <Box
          flexGrow="1"
          flexBasis={mayStandBeside ? "9rem" : "full"}
          minW="0"
          fontSize="sm"
          lineHeight="short"
        >
          {toast.title && (
            <Toast.Title asChild color={styles.titleColor}>
              <span>{toast.title}</span>
            </Toast.Title>
          )}
          {toast.title && toast.description && " "}
          {toast.description && (
            <Toast.Description asChild>
              <span>{toast.description}</span>
            </Toast.Description>
          )}
        </Box>
        {toast.action && (
          <Toast.ActionTrigger
            aria-label={toast.action.name}
            borderColor="border-subtle-01"
            color="tertiary"
            fontWeight="medium"
            fontSize="sm"
            _hover={{ color: "tertiary-hover" }}
            css={pressArea()}
          >
            {toast.action.label}
          </Toast.ActionTrigger>
        )}
      </Flex>
      {toast.closable && (
        <Toast.CloseTrigger
          // in the corner, in a column of its own beside the text
          top="0"
          insetEnd="0"
          mt="-3"
          me="-3"
          ms={besideClose}
          // its press area passes the notice's edge, where the strip that joins two notices would lie over it
          zIndex="1"
          css={pressArea()}
          minW="24px"
          minH="24px"
          color="on-muted"
          p="1"
          borderRadius="sm"
          _hover={{ bg: "layer-hover-02", color: "foreground" }}
        />
      )}
    </Toast.Root>
  );
};

/** priority notices keep the top bar's place clear */
const topOffset =
  "calc(var(--chakra-sizes-layout-navbar) + var(--chakra-spacing-4))";

/** the gap notices keep from a wide window's foot, in pixels */
const footGap = 24;
/** the gap they keep from a narrow window's floating bar, back to top and the footer, in pixels */
const controlGap = 12;
/** at the page's end the footer comes into view, and lifts back to top. notices rise above whichever is higher. */
const abovePageEnd = `var(--back-to-top-reach, 0px) + ${controlGap}px, var(--footer-reach, 0px) + ${controlGap}px`;
const bottomOffset = {
  base: `max(var(--chakra-sizes-layout-bottom-bar-clearance) + ${controlGap}px, ${abovePageEnd})`,
  lg: `max(${footGap}px, ${abovePageEnd})`,
};
/** back to top is 3rem tall, 12px above the floating bar; in a wide window 2.75rem tall, 1.5rem above its foot */
const aboveBackToTop = {
  base: `max(var(--chakra-sizes-layout-bottom-bar-clearance) + ${2 * controlGap}px + var(--chakra-sizes-12), ${abovePageEnd})`,
  lg: `max(var(--chakra-spacing-6) + var(--chakra-sizes-11) + ${controlGap}px, ${abovePageEnd})`,
};

/**
 * the toaster as it is built: Chakra declares it without a ref, but it forwards one to the toasts' group, which each
 * toaster measures
 */
const GroupToaster = ChakraToaster as React.ForwardRefExoticComponent<
  ToasterProps & React.RefAttributes<HTMLDivElement>
>;

type ToastStore = typeof rawToaster;

/** the toasts showing in a toaster's group, newest first, leaving out any that the store has told to go */
function toastsShowing(group: HTMLElement, store: ToastStore) {
  const elements = Array.from(group.children).filter(
    (element) => element instanceof HTMLElement,
  );
  return store.getVisibleToasts().flatMap((toast) => {
    const { id, type, duration } = toast;
    const height = elements.find(
      ({ dataset }) => dataset.toast === id,
    )?.offsetHeight;
    if (!id || !height || "message" in toast) return [];
    const isTimed = type !== "loading" && duration !== Infinity;
    return [{ id, height, isTimed }];
  });
}

/** the height of toasts laid out one above the other with the store's gap between them */
const stackHeight = (toasts: { height: number }[], { attrs }: ToastStore) =>
  toasts.reduce((sum, { height }) => sum + height, 0) +
  attrs.gap * Math.max(toasts.length - 1, 0);

/**
 * lets the oldest toasts go until the rest take at most half the window. one that waits to be closed stays, and so does
 * the newest, however tall.
 */
function makeRoom(group: HTMLElement, store: ToastStore) {
  const staying = toastsShowing(group, store);
  for (const toast of staying.slice(1).reverse()) {
    if (stackHeight(staying, store) <= window.innerHeight / 2) return;
    if (!toast.isTimed) continue;
    staying.splice(staying.indexOf(toast), 1);
    store.dismiss(toast.id);
  }
}

/**
 * makes room for each toast that arrives in a toaster's group, and gives the height of those showing, stacked and of
 * the newest alone. the group lays them out by position, not by flow.
 */
function useToastStack(store: ToastStore) {
  const [group, setGroup] = useState<HTMLDivElement | null>(null);
  const [stacked, setStacked] = useState(0);
  const [newest, setNewest] = useState(0);
  useEffect(() => {
    if (!group) return;
    const measure = () => {
      const toasts = toastsShowing(group, store);
      setNewest(toasts[0]?.height ?? 0);
      setStacked(stackHeight(toasts, store));
    };
    makeRoom(group, store);
    measure();
    // a toast's arrival, departure and measured height all rewrite the group's children or style
    const changed = new MutationObserver((changes) => {
      if (changes.some(({ addedNodes }) => addedNodes.length))
        makeRoom(group, store);
      measure();
    });
    changed.observe(group, {
      childList: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    return () => changed.disconnect();
  }, [group, store]);
  return { group, setGroup, stacked, newest };
}

/**
 * routine notices sit near the foot of a wide window, and in a narrow one they clear the open position of the floating
 * bar. at both they clear back to top while it shows, and the footer as it comes into view. an open film pop-up can
 * override this placement.
 */
export const Toaster = () => {
  const obstacle = useNoticeObstacle();
  const backToTopShown = useBackToTopShown();
  const { group, setGroup, stacked, newest } = useToastStack(rawToaster);
  useNoticeReaches(group);
  // beside an open pop-up, toasts take the place that covers least of it, and of the bars unless the pop-up already
  // holds the page
  const besidePopUp = (popUp: NonNullable<typeof obstacle>) => {
    const pill = bottomBarTop();
    return `${noticeBottom(popUp, {
      bar: tokenPixels("--chakra-sizes-layout-navbar"),
      pill,
      foot: pill === null ? footGap : popUp.window - pill + controlGap,
      gap: tokenPixels("--chakra-spacing-4"),
      notices: stacked,
    })}px`;
  };
  return (
    <Portal>
      <GroupToaster
        ref={setGroup}
        toaster={rawToaster}
        insetInline={{ mdDown: "4" }}
        css={{
          "--usual-bottom": backToTopShown ? aboveBackToTop : bottomOffset,
        }}
        // override the default bottom: 0. a window too short for the usual gap gives it up before a notice's top, and
        // one too short for every notice keeps the newest.
        style={{
          bottom: obstacle
            ? besidePopUp(obstacle)
            : `min(var(--usual-bottom), max(100dvh - ${stacked}px, min(0px, 100dvh - ${newest}px)))`,
          top: "auto",
        }}
      >
        {renderToast}
      </GroupToaster>
    </Portal>
  );
};

/**
 * priority notices sit below the top bar's open position, even when it is folded
 */
export const PriorityToaster = () => {
  const { setGroup } = useToastStack(rawPriorityToaster);
  return (
    <Portal>
      <GroupToaster
        ref={setGroup}
        toaster={rawPriorityToaster}
        insetInline={{ mdDown: "4" }}
        // keep the top bar's clearance while the shell folds
        style={{ top: topOffset, bottom: "auto" }}
      >
        {renderToast}
      </GroupToaster>
    </Portal>
  );
};
