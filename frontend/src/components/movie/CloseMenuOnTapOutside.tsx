import { useEffect, useEffectEvent, type RefObject } from "react";
import { useMenuContext } from "@chakra-ui/react";

/**
 * placed inside a menu, closes it by a tap outside it, and keeps that tap from whatever is under the finger: by itself
 * the menu closes and the tap goes on to press the link or button there as well. a finger that scrolls or swipes is
 * left alone. focus returns to the menu's button.
 */
export function CloseMenuOnTapOutside({
  content,
}: {
  content: RefObject<HTMLElement | null>;
}) {
  const { open, setOpen } = useMenuContext();
  const close = useEffectEvent(() => setOpen(false));

  useEffect(() => {
    if (!open) return;
    const isOutside = ({ target }: Event) =>
      target instanceof Node && !content.current?.contains(target);
    // left uncancelled, so the finger can still scroll the page or a row
    const onPointerDown = (event: Event) => {
      if (isOutside(event)) event.stopPropagation();
    };
    const onPress = (event: Event) => {
      if (!isOutside(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type === "click") close();
    };
    // on the way down, before anything on the page hears of it. a cancelled mousedown moves no focus
    const capture = { capture: true };
    window.addEventListener("pointerdown", onPointerDown, capture);
    window.addEventListener("mousedown", onPress, capture);
    window.addEventListener("click", onPress, capture);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, capture);
      window.removeEventListener("mousedown", onPress, capture);
      window.removeEventListener("click", onPress, capture);
    };
  }, [open, content]);

  return null;
}
