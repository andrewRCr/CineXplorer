import { useRef, useState, type RefObject } from "react";
import { Button, Drawer, IconButton, Portal } from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import { clearedFilters } from "@/constants/browseDefaults";
import { touchSize } from "@/theme/touch-target";
import FilterRows, { type FilterRowsProps } from "./FilterRows";

interface FilterSheetProps extends FilterRowsProps {
  open: boolean;
  onClose: () => void;
  openerRef: RefObject<HTMLButtonElement | null>;
  buttonWords: string;
}

export default function FilterSheet({
  filters,
  browseParams,
  onChange,
  open,
  onClose,
  openerRef,
  buttonWords,
}: FilterSheetProps) {
  const rows = useRef<HTMLDivElement>(null);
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
      initialFocusEl={() => rows.current?.querySelector("button") ?? null}
      finalFocusEl={() => openerRef.current}
    >
      <Portal>
        <Drawer.Backdrop _motionReduce={{ animation: "none" }} />
        <Drawer.Positioner>
          <Drawer.Content
            bg="layer-02"
            color="foreground"
            borderTopRadius="2xl"
            fontSize="md"
            maxH="calc(100dvh - max(3rem, env(safe-area-inset-top, 0px)))"
            paddingInlineStart="env(safe-area-inset-left, 0px)"
            paddingInlineEnd="env(safe-area-inset-right, 0px)"
            css={{
              "@media (height < 37.5rem)": {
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
            >
              <Drawer.Title>Filters</Drawer.Title>
              <Button
                variant="ghost"
                color="destructive"
                _hover={{ color: "destructive", bg: "tertiary/8" }}
                css={touchSize}
                onClick={() => onChange(clearedFilters())}
              >
                Clear all
              </Button>
              <Drawer.CloseTrigger asChild>
                <IconButton
                  aria-label="Close"
                  variant="ghost"
                  position="static"
                  css={touchSize}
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
              py="1"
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
            >
              <Drawer.ActionTrigger asChild>
                <Button w="full" css={touchSize}>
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
