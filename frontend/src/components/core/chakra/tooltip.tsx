/**
 * Tooltip wrapper providing simplified API over Chakra UI v3 compound components
 *
 * features:
 * - simple `content` prop instead of nested children
 * - arrow shown by default (set showArrow={false} to hide)
 * - uses tooltip recipe for consistent styling (popover/on-popover tokens)
 * - portalled by default for proper z-index stacking
 * - stays open while the pointer is on it (set interactive={false} for one its owner closes itself)
 */
import { Tooltip as ChakraTooltip, Portal } from "@chakra-ui/react";
import * as React from "react";

export interface TooltipProps extends ChakraTooltip.RootProps {
  /** whether to show the arrow indicator (default: true) */
  showArrow?: boolean;
  /** whether to render in a portal (default: true) */
  portalled?: boolean;
  /** container ref for portal rendering */
  portalRef?: React.RefObject<HTMLElement>;
  /** tooltip content */
  content: React.ReactNode;
  /** props passed to Tooltip.Content */
  contentProps?: ChakraTooltip.ContentProps;
  /** whether the tooltip is disabled */
  disabled?: boolean;
  /**
   * the owner opens and closes the tooltip itself: the child is drawn as it is, without the library's trigger
   * handlers, and `ids.trigger` names the element the tooltip is placed against
   */
  detached?: boolean;
}

function PortalledPositioner({
  container,
  ...props
}: React.ComponentProps<"div"> & {
  container?: TooltipProps["portalRef"];
}) {
  return (
    <Portal container={container}>
      <div {...props} />
    </Portal>
  );
}

export const Tooltip = React.forwardRef<HTMLDivElement, TooltipProps>(
  function Tooltip(props, ref) {
    const {
      showArrow = true,
      children,
      disabled,
      portalled = true,
      content,
      contentProps,
      portalRef,
      detached,
      interactive = true,
      ...rest
    } = props;

    if (disabled) return children;

    const overlay = (
      <ChakraTooltip.Content ref={ref} {...contentProps}>
        {showArrow && (
          <ChakraTooltip.Arrow>
            <ChakraTooltip.ArrowTip />
          </ChakraTooltip.Arrow>
        )}
        {content}
      </ChakraTooltip.Content>
    );

    return (
      <ChakraTooltip.Root interactive={interactive} {...rest}>
        {detached ? (
          children
        ) : (
          <ChakraTooltip.Trigger asChild>{children}</ChakraTooltip.Trigger>
        )}
        {/* the positioner's presence check also gates the portal */}
        <ChakraTooltip.Positioner asChild={portalled}>
          {portalled ? (
            <PortalledPositioner container={portalRef}>
              {overlay}
            </PortalledPositioner>
          ) : (
            overlay
          )}
        </ChakraTooltip.Positioner>
      </ChakraTooltip.Root>
    );
  },
);
