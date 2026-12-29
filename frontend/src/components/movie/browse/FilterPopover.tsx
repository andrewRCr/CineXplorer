import { useId, useRef, type ReactNode, type RefObject } from "react";
import { Box, Button, Popover, VisuallyHidden } from "@chakra-ui/react";
import { FiChevronDown } from "react-icons/fi";
import { useCloseOnTapOutside } from "@/hooks/useCloseOnTapOutside";
import { markOnFill } from "@/theme/color/mark-fills";
import { pressArea } from "@/theme/touch-target";
import { filterChoiceInset } from "./FilterChoices";

interface FilterPopoverProps {
  name: string;
  width: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  controls: RefObject<HTMLElement | null>;
  words: ReactNode;
  active: boolean;
  controlLabel?: string;
  description?: string;
  children: ReactNode;
}

const join = "0.5rem + 1px";
const viewportWidth = "var(--available-width, calc(100dvw - 2rem))";

export default function FilterPopover({
  name,
  width,
  open,
  onOpenChange,
  controls,
  words,
  active,
  controlLabel,
  description,
  children,
}: FilterPopoverProps) {
  const descriptionId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const returnFocus = () => trigger.current?.focus({ preventScroll: true });
  useCloseOnTapOutside({
    open,
    content,
    onClose: () => {
      returnFocus();
      onOpenChange(false);
    },
    canPress: (target) => {
      const button = target.closest("button");
      return !!button && !!controls.current?.contains(button);
    },
  });

  const rem = open
    ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    : 16;
  const closedFill = active ? markOnFill : "field-02";
  const closedBorder = active ? "imdb-gold" : "button-outline";
  const openSurface = { bg: "layer-02", borderColor: "border-strong-02" };

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open }) => onOpenChange(open)}
      portalled={false}
      lazyMount
      initialFocusEl={() =>
        content.current?.querySelector<HTMLElement>(
          "button:not(:disabled), input[type='checkbox']:not(:disabled)",
        ) ?? null
      }
      restoreFocus={false}
      onEscapeKeyDown={returnFocus}
      onPointerDownOutside={(event) => {
        if (event.detail.focusable || event.detail.contextmenu) return;
        // the browser can still move focus after pointerdown
        requestAnimationFrame(() => {
          const focused = document.activeElement;
          if (focused === document.body || content.current?.contains(focused))
            returnFocus();
        });
      }}
      positioning={{
        placement: "bottom-start",
        gutter: rem / 2,
        flip: false,
        boundary: [],
        overflowPadding: rem,
        async updatePosition({ updatePosition, floatingElement }) {
          await updatePosition();
          const panel = content.current;
          const button = trigger.current;
          if (!panel || !button || !floatingElement?.contains(panel)) return;
          const { left, right } = panel.getBoundingClientRect();
          const control = button.getBoundingClientRect();
          panel.toggleAttribute(
            "data-joined-left",
            Math.abs(left - control.left) < 1,
          );
          panel.toggleAttribute(
            "data-joined-right",
            Math.abs(right - control.right) < 1,
          );
        },
      }}
    >
      <Popover.Anchor
        position="relative"
        flexShrink="0"
        h={{ base: "10", lg: "8" }}
        // also handle keyboard focus leaving on devices where Zag only watches presses
        onBlur={(event) => {
          if (
            open &&
            event.relatedTarget instanceof Node &&
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            onOpenChange(false);
          }
        }}
      >
        <Popover.Trigger asChild>
          <Button
            ref={trigger}
            aria-label={controlLabel ?? name}
            aria-describedby={description ? descriptionId : undefined}
            variant="outline"
            h={open ? `calc(100% + ${join})` : "full"}
            pb={open ? `calc(${join} + 1px)` : undefined}
            px="3"
            gap="1.5"
            fontSize="sm"
            whiteSpace="nowrap"
            bg={closedFill}
            borderColor={closedBorder}
            color="foreground"
            css={[
              pressArea(open ? { bottom: "0px" } : undefined),
              { "& svg": { w: "1rem", h: "1rem" } },
            ]}
            onClick={() => {
              if (open) returnFocus();
            }}
            transitionProperty="none"
            _hover={{
              bg: active ? closedFill : "tertiary/8",
              borderColor: closedBorder,
            }}
            _expanded={{
              ...openSurface,
              _hover: openSurface,
              color: active ? "imdb-gold" : "foreground",
              borderBottomWidth: "0",
              borderBottomRadius: "0",
              zIndex: "calc({zIndex.popover} + 1)",
            }}
          >
            {words}
            <Box
              as="span"
              aria-hidden="true"
              display="grid"
              transform={open ? "rotate(180deg)" : undefined}
            >
              <FiChevronDown />
            </Box>
          </Button>
        </Popover.Trigger>
        {description && (
          <VisuallyHidden id={descriptionId}>{description}</VisuallyHidden>
        )}
        <Popover.Positioner>
          <Popover.Content
            ref={content}
            aria-label={name}
            inert={!open}
            {...openSurface}
            color="foreground"
            borderWidth="1px"
            // the choices bring their own room for a focus ring
            p={`calc(0.75rem - ${filterChoiceInset})`}
            w="min-content"
            minW={`min(${width}rem, ${viewportWidth})`}
            maxW={viewportWidth}
            css={{
              "&[data-joined-left]": { borderTopLeftRadius: "0" },
              "&[data-joined-right]": { borderTopRightRadius: "0" },
            }}
            _open={{ animationName: "fade-in" }}
            _closed={{ animationName: "fade-out" }}
            _motionReduce={{
              _open: { animation: "none" },
              _closed: { animation: "none" },
            }}
          >
            <Box
              overflowY="auto"
              overscrollBehaviorY="contain"
              scrollPadding="4px"
              scrollbarWidth="none"
            >
              {children}
            </Box>
          </Popover.Content>
        </Popover.Positioner>
      </Popover.Anchor>
    </Popover.Root>
  );
}
