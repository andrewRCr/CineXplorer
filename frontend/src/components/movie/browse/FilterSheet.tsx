import { useMemo, useRef, useState, type Ref, type RefObject } from "react";
import {
  Button,
  Drawer,
  IconButton,
  Portal,
  mergeRefs,
} from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import { useNoticeFocus } from "@/components/core/useNoticeFocus";
import {
  sheetPlace,
  usePlaceForNotices,
} from "@/components/core/usePlaceForNotices";
import { clearedFilters } from "@/constants/browseDefaults";
import { touchSize } from "@/theme/touch-target";
import FilterRows, { type FilterRowsProps } from "./FilterRows";

const shortWindow = "@media (height < 37.5rem)";
const sheetButton = [touchSize, { [shortWindow]: { h: "auto" } }];

interface FilterSheetProps extends FilterRowsProps {
  ref?: Ref<HTMLDivElement>;
  open: boolean;
  onClose: () => void;
  openerRef: RefObject<HTMLButtonElement | null>;
  buttonWords: string;
}

export default function FilterSheet({
  ref,
  filters,
  browseParams,
  onChange,
  open,
  onClose,
  openerRef,
  buttonWords,
}: FilterSheetProps) {
  const rows = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<HTMLDivElement | null>(null);
  const sheetRef = useMemo(() => mergeRefs(ref, setSheet), [ref]);
  usePlaceForNotices(open ? sheet : null, sheetPlace);
  useNoticeFocus(sheet, open, () => openerRef.current);
  const [opening, setOpening] = useState({ open, count: 0 });
  // the drawer keeps the current rows during its exit animation
  if (opening.open !== open) {
    setOpening({ open, count: opening.count + (open ? 1 : 0) });
  }

  return (
    <Drawer.Root
      open={open}
      onOpenChange={({ open }) => {
        if (!open) onClose();
      }}
      placement="bottom"
      trapFocus={false}
      restoreFocus={false}
      initialFocusEl={() => rows.current?.querySelector("button") ?? null}
    >
      <Portal>
        <Drawer.Backdrop _motionReduce={{ animation: "none" }} />
        <Drawer.Positioner
          w="full"
          pointerEvents={open ? "auto" : "none"}
          // Safari sends no click for a tap where nothing listens for one, and the drawer waits for it to close
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <Drawer.Content
            ref={sheetRef}
            bg="layer-02"
            color="foreground"
            borderTopRadius="2xl"
            fontSize="md"
            maxH="calc(100dvh - max(3rem, env(safe-area-inset-top, 0px)))"
            paddingInlineStart="env(safe-area-inset-left, 0px)"
            paddingInlineEnd="env(safe-area-inset-right, 0px)"
            css={{
              [shortWindow]: {
                maxH: "calc(100dvh - env(safe-area-inset-top, 0px))",
              },
            }}
            _motionReduce={{ animation: "none" }}
          >
            <Drawer.Header
              flexShrink="0"
              minH="14"
              ps="4"
              pe="0"
              py="0"
              gap="0"
              css={{ [shortWindow]: { minH: "48px" } }}
            >
              <Drawer.Title>Filters</Drawer.Title>
              <Button
                variant="ghost"
                color="destructive"
                _hover={{ color: "destructive", bg: "tertiary/8" }}
                css={sheetButton}
                onClick={() => onChange(clearedFilters())}
              >
                Clear all
              </Button>
              <Drawer.CloseTrigger asChild>
                <IconButton
                  aria-label="Close"
                  variant="ghost"
                  position="static"
                  css={sheetButton}
                >
                  <LuX />
                </IconButton>
              </Drawer.CloseTrigger>
            </Drawer.Header>
            <Drawer.Body
              key={opening.count}
              ref={rows}
              px="4"
              // room for the first and last rows' focus rings
              py="max(4px, 0.25rem)"
              scrollPaddingBlock="4px"
              css={{ [shortWindow]: { py: "4px" } }}
              minH="0"
              overscrollBehaviorY="contain"
              scrollbarWidth="none"
            >
              <FilterRows
                filters={filters}
                browseParams={browseParams}
                onChange={onChange}
              />
            </Drawer.Body>
            <Drawer.Footer
              flexShrink="0"
              px="4"
              pt="3"
              pb="calc(0.75rem + env(safe-area-inset-bottom, 0px))"
              borderTopWidth="1px"
              borderColor="border-strong-01"
              css={{
                [shortWindow]: {
                  pt: "4px",
                  pb: "calc(4px + env(safe-area-inset-bottom, 0px))",
                },
              }}
            >
              <Drawer.ActionTrigger asChild>
                <Button w="full" css={sheetButton}>
                  {buttonWords}
                </Button>
              </Drawer.ActionTrigger>
            </Drawer.Footer>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
