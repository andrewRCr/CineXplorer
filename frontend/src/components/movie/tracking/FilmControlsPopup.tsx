import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Drawer, IconButton, Popover, Portal } from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import { NOTICE_CLEARANCE } from "@/components/core/chakra/toaster";
import { touchTarget } from "@/theme/touch-target";

const sheetClearance = (sheet: HTMLElement) => sheet.offsetHeight;

// notices take the roomier side of the menu and its button: just above both when they sit low, at the window's foot
// below them when they sit high
function menuClearance(menu: HTMLElement, button: HTMLElement | null) {
  const boxes = [menu, button].flatMap((part) =>
    part ? [part.getBoundingClientRect()] : [],
  );
  const top = Math.min(...boxes.map((box) => box.top));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return top >= window.innerHeight - bottom ? window.innerHeight - top : null;
}

/** while the pop-up is open, the room it takes from the window's foot lifts the toasts above it, clear of its controls */
function useNoticeClearance(
  popup: HTMLElement | null,
  clearance: (popup: HTMLElement) => number | null,
) {
  useEffect(() => {
    if (!popup) return;
    const root = document.documentElement;
    const measure = () => {
      const room = clearance(popup);
      if (room === null) root.style.removeProperty(NOTICE_CLEARANCE);
      else root.style.setProperty(NOTICE_CLEARANCE, `${room}px`);
    };
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(popup);
    // the menu is placed again as the page scrolls and its button moves, and the button with it
    const placed = new MutationObserver(measure);
    placed.observe(popup, { attributeFilter: ["style"] });
    window.addEventListener("resize", measure);
    return () => {
      resized.disconnect();
      placed.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty(NOTICE_CLEARANCE);
    };
  }, [popup, clearance]);
}

interface FilmControlsPopupProps {
  form: "sheet" | "menu";
  open: boolean;
  triggerId: string;
  contentRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  children: ReactNode;
}

export function FilmControlsPopup({
  form,
  open,
  triggerId,
  contentRef,
  onClose,
  children,
}: FilmControlsPopupProps) {
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null);
  const [menu, setMenu] = useState<HTMLDivElement | null>(null);
  const sheetRef = useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node;
      setSheet(node);
    },
    [contentRef],
  );

  const menuAndButtonClearance = useCallback(
    (placed: HTMLElement) =>
      menuClearance(placed, document.getElementById(triggerId)),
    [triggerId],
  );
  useNoticeClearance(sheet, sheetClearance);
  useNoticeClearance(menu, menuAndButtonClearance);

  // remove the focus trap, scroll lock and outside dismissal together when the controls close
  if (!open) return null;

  const root = {
    open,
    restoreFocus: false,
    onOpenChange: ({ open: next }: { open: boolean }) => {
      if (!next) onClose();
    },
  };
  const content = {
    ref: contentRef,
    "aria-label": "Your film",
    "aria-labelledby": undefined,
    "aria-describedby": undefined,
    bg: "layer-02",
    color: "foreground",
  };

  if (form === "sheet") {
    return (
      <Drawer.Root {...root} placement="bottom" initialFocusEl={() => false}>
        <Portal>
          <Drawer.Backdrop />
          <Drawer.Positioner>
            <Drawer.Content {...content} ref={sheetRef}>
              <Drawer.Body p="4">{children}</Drawer.Body>
              <Drawer.CloseTrigger asChild>
                <IconButton
                  aria-label="Close"
                  variant="ghost"
                  css={touchTarget}
                >
                  <LuX />
                </IconButton>
              </Drawer.CloseTrigger>
            </Drawer.Content>
          </Drawer.Positioner>
        </Portal>
      </Drawer.Root>
    );
  }

  return (
    <Popover.Root
      {...root}
      autoFocus={false}
      // the shared button also serves as the anchor and is excluded from outside dismissal
      ids={{ trigger: triggerId }}
      positioning={{ placement: "bottom", overflowPadding: 8 }}
    >
      <Portal>
        <Popover.Positioner ref={setMenu}>
          <Popover.Content
            {...content}
            w="min(360px, calc(100vw - 16px))"
            maxH="var(--available-height)"
            overflowY="auto"
          >
            <Popover.Body p="4">{children}</Popover.Body>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover.Root>
  );
}
