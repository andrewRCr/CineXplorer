import {
  useCallback,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Box,
  Button,
  Popover,
  VisuallyHidden,
  type ButtonProps,
  type SystemStyleObject,
} from "@chakra-ui/react";
import { FiChevronDown } from "react-icons/fi";
import {
  menuPlace,
  usePlaceForNotices,
} from "@/components/core/noticePlacement";
import { useCloseOnTapOutside } from "@/hooks/useCloseOnTapOutside";
import { markOnFill } from "@/theme/color/mark-fills";
import { onTouch, pressArea, pressRoom } from "@/theme/touch-target";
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
  triggerProps?: Omit<ButtonProps, "css"> & { css?: SystemStyleObject };
  maxHeight?: string;
  footer?: ReactNode;
  children: ReactNode;
}

const join = "0.5rem + 1px";
const viewportWidth = "var(--available-width, calc(100dvw - 2rem))";
const rangeOpen = "&:has([role='combobox'][aria-expanded='true'])";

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
  triggerProps,
  maxHeight,
  footer,
  children,
}: FilterPopoverProps) {
  const descriptionId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [positioner, setPositioner] = useState<HTMLDivElement | null>(null);
  const place = useCallback(
    (panel: HTMLElement) => menuPlace(panel, trigger.current),
    [],
  );
  usePlaceForNotices(open ? positioner : null, place);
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
  const padding = footer ? "0px" : `calc(0.75rem - ${filterChoiceInset})`;
  // at a small text size a press on the open control reaches past its foot, and nothing else may be there
  const controlHeight = footer ? "2.5rem" : "2rem";
  const roomUnderControl = pressRoom(`(${controlHeight} + ${join})`);

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open }) => onOpenChange(open)}
      portalled={false}
      lazyMount
      unmountOnExit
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
          panel.style.setProperty("--control-x", `${control.left - left}px`);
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
        // a solid base, so what is behind a see-through bar never shows through a control's words
        bg="layer-01"
        borderRadius="md"
        css={{ [`${rangeOpen} > button`]: { zIndex: "auto" } }}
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
            px="3"
            gap="1.5"
            fontSize="sm"
            whiteSpace="nowrap"
            bg={closedFill}
            borderColor={closedBorder}
            color="foreground"
            {...triggerProps}
            h={open ? `calc(100% + ${join})` : "full"}
            pb={open ? `calc(${join} + 1px)` : undefined}
            css={[
              { "& svg": { w: "1rem", h: "1rem" } },
              triggerProps?.css,
              pressArea(),
            ]}
            onClick={() => {
              if (open) returnFocus();
            }}
            transitionProperty="none"
            _hover={
              triggerProps
                ? undefined
                : {
                    bg: active ? closedFill : "tertiary/8",
                    borderColor: closedBorder,
                  }
            }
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
            {!triggerProps && (
              <Box
                as="span"
                aria-hidden="true"
                display="grid"
                transform={open ? "rotate(180deg)" : undefined}
              >
                <FiChevronDown />
              </Box>
            )}
          </Button>
        </Popover.Trigger>
        {description && (
          <VisuallyHidden id={descriptionId}>{description}</VisuallyHidden>
        )}
        <Popover.Positioner ref={setPositioner}>
          <Popover.Content
            ref={content}
            aria-label={name}
            inert={!open}
            {...openSurface}
            color="foreground"
            borderWidth="1px"
            // the choices bring their own room for a focus ring
            p={padding}
            maxH={
              maxHeight
                ? `min(var(--available-height, 100dvh), ${maxHeight})`
                : undefined
            }
            w={footer ? `${width}rem` : "min-content"}
            minW={`min(${width}rem, ${viewportWidth})`}
            maxW={viewportWidth}
            css={{
              ...onTouch({ pt: `max(${padding}, ${roomUnderControl})` }),
              "&[data-joined-left]": { borderTopLeftRadius: "0" },
              "&[data-joined-right]": { borderTopRightRadius: "0" },
              // From's or To's list can open upwards across the control, which then lies under the pop-up. this strip
              // keeps the two joined
              [rangeOpen]: {
                _before: {
                  content: '""',
                  position: "absolute",
                  top: "-1px",
                  left: "var(--control-x, 0px)",
                  w: "calc(var(--reference-width) - 2px)",
                  h: "1px",
                  bg: "layer-02",
                  pointerEvents: "none",
                },
              },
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
              px={footer ? "4" : undefined}
              py={footer ? filterChoiceInset : undefined}
              overscrollBehaviorY="contain"
              scrollPadding="4px"
              scrollbarWidth="none"
            >
              {children}
            </Box>
            {footer && <Box flexShrink="0">{footer}</Box>}
          </Popover.Content>
        </Popover.Positioner>
      </Popover.Anchor>
    </Popover.Root>
  );
}
