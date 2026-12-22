import { useEffect, useEffectEvent, type RefObject } from "react";
import { useMenuContext } from "@chakra-ui/react";

/**
 * placed inside a menu, closes it by a finger's tap outside it, and keeps that tap from whatever is under the finger:
 * by itself the menu closes and the tap goes on to press the link or button there as well. a finger that scrolls or
 * swipes is left alone, and so is a mouse. focus returns to the menu's button.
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
    let isTap = false;
    const onPointerDown = (event: PointerEvent) => {
      const { target, pointerType } = event;
      isTap =
        pointerType !== "mouse" &&
        target instanceof Node &&
        !content.current?.contains(target);
      // left uncancelled, so the finger can still scroll the page or a row
      if (isTap) event.stopPropagation();
    };
    // the mouse events a browser sends after a tap. a cancelled mousedown moves no focus
    const onPress = (event: MouseEvent) => {
      if (!isTap) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type === "click") close();
    };
    // on the way down, before anything on the page hears of it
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
