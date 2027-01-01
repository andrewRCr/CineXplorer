import type { ReactNode } from "react";
import { Link } from "@chakra-ui/react";
import { textLinkStyle } from "@/components/common/textLinkStyle";

/**
 * "try the demo" as words in a sentence: a button drawn as the link beside it. the solid button is Home's alone.
 *
 * it is never `disabled`, which would drop the visitor's focus as a start begins; `useDemoStart` ignores a second press.
 */
export function DemoTextButton({
  isStarting,
  isWaiting = false,
  onPress,
  children,
  startingWords,
}: {
  isStarting: boolean;
  /** something else on the page has to finish first */
  isWaiting?: boolean;
  onPress: () => void;
  children: ReactNode;
  /** what it reads while the demo is made, in the case its sentence needs */
  startingWords: "Making your demo…" | "making your demo…";
}) {
  const isOff = isStarting || isWaiting;
  return (
    <Link asChild {...textLinkStyle}>
      <button
        type="button"
        aria-disabled={isOff || undefined}
        onClick={(event) => {
          // Safari leaves focus where it was when a button is pressed, and the page moves focus on from this one
          event.currentTarget.focus();
          if (!isOff) onPress();
        }}
      >
        {isStarting ? startingWords : children}
      </button>
    </Link>
  );
}
