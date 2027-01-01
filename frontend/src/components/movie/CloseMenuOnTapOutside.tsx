import type { RefObject } from "react";
import { useMenuContext } from "@chakra-ui/react";
import { useCloseOnTapOutside } from "@/hooks/useCloseOnTapOutside";

/** placed inside a menu, closes it by a finger's tap outside it. focus returns to the menu's button */
export function CloseMenuOnTapOutside({
  content,
}: {
  content: RefObject<HTMLElement | null>;
}) {
  const { open, setOpen } = useMenuContext();
  useCloseOnTapOutside({ open, onClose: () => setOpen(false), content });
  return null;
}
