import { useEffect, useEffectEvent, type RefObject } from "react";
import { useMenuContext } from "@chakra-ui/react";

// how far the page, or a row holding the menu's button, may move under an open menu: a nudge as a finger lands
// leaves it open, a scroll closes it
const SCROLL_PX = 8;

/**
 * placed inside a menu, closes it once the page, or a row of cards holding its button, has scrolled away from where it
 * was as the menu opened. focus returns to the button, which may be off screen by then, and nothing scrolls back.
 */
export function CloseMenuOnScroll({
  trigger,
}: {
  trigger: RefObject<HTMLElement | null>;
}) {
  const { open, setOpen } = useMenuContext();
  const close = useEffectEvent(() => setOpen(false));

  useEffect(() => {
    const button = trigger.current;
    if (!open || !button) return;
    const page = { x: window.scrollX, y: window.scrollY };
    // each element holding the button, where it stood: a row of cards is one of them, and the menu itself never is
    const holders = new Map<Element, { x: number; y: number }>();
    for (let node = button.parentElement; node; node = node.parentElement)
      holders.set(node, { x: node.scrollLeft, y: node.scrollTop });
    const moved = (start: { x: number; y: number }, x: number, y: number) =>
      Math.max(Math.abs(x - start.x), Math.abs(y - start.y)) >= SCROLL_PX;
    const onScroll = ({ target }: Event) => {
      if (target === document) {
        if (moved(page, window.scrollX, window.scrollY)) close();
        return;
      }
      const start = target instanceof Element && holders.get(target);
      if (start && moved(start, target.scrollLeft, target.scrollTop)) close();
    };
    // an element's scroll reaches the window only on the way down
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    return () =>
      window.removeEventListener("scroll", onScroll, { capture: true });
  }, [open, trigger]);

  return null;
}
