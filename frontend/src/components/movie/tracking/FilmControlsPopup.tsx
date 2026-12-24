import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  defineStyle,
  Drawer,
  IconButton,
  Popover,
  Portal,
} from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import {
  type NoticeObstacle,
  setNoticeObstacle,
} from "@/components/core/noticePlacement";
import { useNoticeFocus } from "@/components/core/useNoticeFocus";
import { pressArea } from "@/theme/touch-target";

/** the open sheet's place, at the window's foot, all of it controls; its backdrop holds the page, bar and all */
function sheetPlace(sheet: HTMLElement) {
  const controls = {
    top: window.innerHeight - sheet.offsetHeight,
    bottom: window.innerHeight,
  };
  return { controls, opener: null, modal: true };
}

/** the open menu's place and the button that opened it, which notices clear with it where they can */
function menuPlace(menu: HTMLElement, button: HTMLElement | null) {
  const { top, bottom } = menu.getBoundingClientRect();
  const opener = button?.getBoundingClientRect();
  return {
    controls: { top, bottom },
    opener: opener ? { top: opener.top, bottom: opener.bottom } : null,
    modal: false,
  };
}

/** while the pop-up is open, it tells the notices where it sits, so they keep clear of its controls */
function usePlaceForNotices(
  popup: HTMLElement | null,
  place: (popup: HTMLElement) => Omit<NoticeObstacle, "window">,
) {
  useEffect(() => {
    if (!popup) return;
    const measure = () =>
      setNoticeObstacle({ ...place(popup), window: window.innerHeight });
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
      setNoticeObstacle(null);
    };
  }, [popup, place]);
}

/**
 * the sheet's close button grows with the title it stands beside, and takes a finger's press past its edges at small
 * text. the press area's own `relative` would take it out of the sheet's corner.
 */
const closeStyle = defineStyle({
  ...pressArea(),
  position: "absolute",
  boxSize: "12",
});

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

  const menuAndButtonPlace = useCallback(
    (placed: HTMLElement) =>
      menuPlace(placed, document.getElementById(triggerId)),
    [triggerId],
  );
  usePlaceForNotices(sheet, sheetPlace);
  usePlaceForNotices(menu, menuAndButtonPlace);
  useNoticeFocus(sheet, open);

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
      <Drawer.Root
        {...root}
        placement="bottom"
        trapFocus={false}
        initialFocusEl={() => false}
      >
        <Portal>
          <Drawer.Backdrop />
          <Drawer.Positioner>
            <Drawer.Content {...content} ref={sheetRef}>
              <Drawer.Body p="4">{children}</Drawer.Body>
              <Drawer.CloseTrigger asChild>
                <IconButton
                  aria-label="Close"
                  variant="ghost"
                  css={closeStyle}
                  // level with the title's first line, whose middle is half its 1.25rem under the sheet's padding
                  top="0.5"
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
