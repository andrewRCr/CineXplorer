import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Drawer, IconButton, Popover, Portal } from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import { OPEN_SHEET_HEIGHT } from "@/components/core/chakra/toaster";
import { touchTarget } from "@/theme/touch-target";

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
  const sheetRef = useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node;
      setSheet(node);
    },
    [contentRef],
  );

  // while the sheet is open, its height lifts the toasts above it, so a notice never covers its controls
  useEffect(() => {
    if (!sheet) return;
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty(OPEN_SHEET_HEIGHT, `${sheet.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sheet);
    return () => {
      observer.disconnect();
      root.style.removeProperty(OPEN_SHEET_HEIGHT);
    };
  }, [sheet]);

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
        <Popover.Positioner>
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
