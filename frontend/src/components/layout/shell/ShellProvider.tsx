import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { Box } from "@chakra-ui/react";
import { useBackToTopShown } from "@/components/core/noticePlacement";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useFoldOnScroll } from "@/hooks/useFoldOnScroll";
import { tokenPixels } from "@/utilities/tokenPixels";
import {
  hasOpenList,
  hasOpenMenu,
  isAccountButton,
  isFilterList,
} from "./holds";
import { bottomBarTop } from "./bottomBarPlace";
import { ShellContext, type SearchFor } from "./useShell";

/**
 * how far from its top a phone's page has to be before a scroll down folds the bars (px). sooner than the filter bar
 * hides by itself on a wider screen, since on a phone the bars take more of the window
 */
const PHONE_FOLD_THRESHOLD = 64;

const formQueries = [
  "(min-width: 64rem)",
  "(min-width: 48rem)",
  "(min-height: 30rem)",
];
/** a phone is narrower than `md`, or narrower than `lg` and too short for a tablet, as one on its side is */
function readForm() {
  const [wide, tablet, tall] = formQueries.map(
    (query) => window.matchMedia(query).matches,
  );
  return wide ? "wide" : tablet && tall ? "tablet" : "phone";
}
function subscribeToForm(changed: () => void) {
  const queries = formQueries.map((query) => window.matchMedia(query));
  for (const query of queries) query.addEventListener("change", changed);
  return () => {
    for (const query of queries) query.removeEventListener("change", changed);
  };
}
/**
 * the window's form, from all its queries at once. a phone turned on its side changes two of them, and the browser
 * reports one at a time, so a hook that took each as it came would call the phone a tablet in between
 */
function useWindowForm() {
  const form = useSyncExternalStore(subscribeToForm, readForm);
  return { isWide: form === "wide", isPhone: form === "phone" };
}

/** the room between the top bar and the floating bar's top edge (px), read again as the window changes */
function readRoom() {
  const pill = bottomBarTop();
  return pill === null
    ? null
    : pill - tokenPixels("--chakra-sizes-layout-navbar");
}
function subscribeToWindow(changed: () => void) {
  window.addEventListener("resize", changed);
  return () => window.removeEventListener("resize", changed);
}

interface ShellProviderProps {
  /** a new name draws the whole frame afresh, its bars and page included, as the sign-in pages need */
  frame?: string;
  children: ReactNode;
}

/**
 * the frame every page sits in, and the wait of its top bar for the sign-in, which is a visit's one wait: a frame drawn
 * afresh doesn't start another
 */
export function ShellProvider({ frame, children }: ShellProviderProps) {
  const auth = useAuthContext();
  const signInKnown =
    !auth ||
    auth.status === "anonymous" ||
    (auth.status === "authenticated" && Boolean(auth.user?.username));
  const [topBarSettled, setTopBarSettled] = useState(signInKnown);
  if (!topBarSettled && signInKnown) setTopBarSettled(true);
  useEffect(() => {
    if (topBarSettled) return;
    const timer = window.setTimeout(() => setTopBarSettled(true), 1000);
    return () => window.clearTimeout(timer);
  }, [topBarSettled]);
  const settleTopBar = useCallback(() => setTopBarSettled(true), []);
  return (
    <ShellFrame
      key={frame}
      topBarSettled={topBarSettled}
      settleTopBar={settleTopBar}
    >
      {children}
    </ShellFrame>
  );
}

/**
 * holds what the bars and the page need to know of each other. on a phone it folds the bars to one button as the page
 * scrolls down, keeping focus on something that shows. three sizes are also on the frame: the room between the top bar
 * and the bottom one as `--room-above-bottom-bar`, the filter bar's height as `--filter-bar-height`, and as
 * `--back-to-top-room` what a narrow window's back to top takes above the bottom bar while it shows, the 12px between
 * them included.
 */
function ShellFrame({
  topBarSettled,
  settleTopBar,
  children,
}: {
  topBarSettled: boolean;
  settleTopBar: () => void;
  children: ReactNode;
}) {
  const [filterBarHeight, setFilterBarHeight] = useState(0);
  const { isPhone, isWide } = useWindowForm();
  const isBackToTopShown = useBackToTopShown();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [narrowRow, setNarrowRow] = useState<HTMLElement | null>(null);
  const [filterBar, setFilterBar] = useState<HTMLElement | null>(null);
  const { folded, open } = useFoldOnScroll({
    enabled: isPhone,
    threshold: PHONE_FOLD_THRESHOLD,
    isHeld: () =>
      isSearchOpen || hasOpenMenu(narrowRow) || hasOpenList(filterBar),
  });

  // one of these that opens as the bars fold brings them back at once, so it never stays open out of reach. one that
  // closes keeps them a little longer, so the control that focus returns to still shows.
  const setSearchOpen = useCallback(
    (next: boolean) => {
      setIsSearchOpen(next);
      open();
    },
    [open],
  );
  // called at once, in the visitor's press: a phone brings its keyboard up only for a focus that follows one
  const barSearches = useRef<Record<"wide" | "narrow", SearchFor | null>>({
    wide: null,
    narrow: null,
  });
  const setBarSearch = useCallback(
    (bar: "wide" | "narrow", search: SearchFor | null) => {
      barSearches.current[bar] = search;
    },
    [],
  );
  const searchFor = useCallback(
    (words: string) => {
      const isWide = window.matchMedia("(min-width: 64rem)").matches;
      flushSync(() => {
        settleTopBar();
        barSearches.current[isWide ? "wide" : "narrow"]?.(words);
      });
    },
    [settleTopBar],
  );
  useEffect(() => {
    if (!isPhone) return;
    const observer = new MutationObserver((changes) => {
      if (
        changes.some(
          ({ target }) =>
            target instanceof Element &&
            (filterBar?.contains(target)
              ? isFilterList(target)
              : isAccountButton(target)),
        )
      )
        open();
    });
    for (const bar of [narrowRow, filterBar])
      if (bar)
        observer.observe(bar, {
          subtree: true,
          attributes: true,
          attributeFilter: ["aria-expanded"],
        });
    return () => observer.disconnect();
  }, [isPhone, narrowRow, filterBar, open]);

  // a fold and an opening each take two renders before the browser paints: in the first, the folded button and the
  // parts a fold hides can all take focus, which moves to where it belongs; the second hides the one or the others
  const [settled, setSettled] = useState(folded);
  const frame = useRef<HTMLDivElement>(null);
  const foldedButton = useRef<HTMLButtonElement>(null);
  const returnLink = useRef<HTMLAnchorElement>(null);
  const pressed = useRef(false);
  useLayoutEffect(() => {
    if (folded === settled) return;
    const focused = document.activeElement;
    if (folded) {
      if (frame.current?.contains(focused) && focused?.closest("[data-folds]"))
        foldedButton.current?.focus({ preventScroll: true });
    } else {
      // a press doesn't focus a button in every browser
      if (pressed.current || focused === foldedButton.current)
        returnLink.current?.focus({ preventScroll: true });
      pressed.current = false;
    }
    // the second render has to follow the focus move and still come before the paint
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettled(folded);
  }, [folded, settled]);

  const openFromButton = useCallback(() => {
    pressed.current = true;
    open();
  }, [open]);

  const room = useSyncExternalStore(subscribeToWindow, readRoom);

  const shell = useMemo(
    () => ({
      filterBarHeight,
      setFilterBarHeight,
      isPhone,
      isWide,
      isFolded: folded,
      isOutOfReach: folded && settled,
      isButtonShown: folded || settled,
      open,
      openFromButton,
      isTopBarWaiting: !topBarSettled,
      isSearchOpen,
      setSearchOpen,
      setBarSearch,
      searchFor,
      setNarrowRow,
      setFilterBar,
      foldedButton,
      returnLink,
    }),
    [
      filterBarHeight,
      isPhone,
      isWide,
      folded,
      settled,
      open,
      openFromButton,
      topBarSettled,
      isSearchOpen,
      setSearchOpen,
      setBarSearch,
      searchFor,
    ],
  );
  return (
    <ShellContext value={shell}>
      <Box
        ref={frame}
        minH="100vh"
        display="flex"
        flexDirection="column"
        bg="background"
        style={
          {
            "--filter-bar-height": `${filterBarHeight}px`,
            "--room-above-bottom-bar": room === null ? undefined : `${room}px`,
            "--back-to-top-room": isBackToTopShown
              ? "calc(3rem + 12px)"
              : "0px",
          } as CSSProperties
        }
      >
        {children}
      </Box>
    </ShellContext>
  );
}
