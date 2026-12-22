import {
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { Button, Flex, Text } from "@chakra-ui/react";
import { keepFocusInView } from "@/components/core/keepFocusInView";
import { touchTarget } from "@/theme/touch-target";

const COLLAPSED_LINES = 4;

export interface CollapsibleTextHandle {
  /** open a cut text and draw its links at once, and say whether there was anything to open */
  openIfClamped(): boolean;
}

interface CollapsibleTextProps {
  ref?: Ref<CollapsibleTextHandle>;
  text: string;
  /** the same words with links among them, drawn only while none are cut off, so no link takes focus out of sight */
  linkedText?: ReactNode;
  preserveLineBreaks?: boolean;
  /** what shares the button's line under the text */
  actions?: ReactNode;
}

/** a text cut at four lines, with a button to open it only when there is more */
export function CollapsibleText({
  ref,
  text,
  linkedText,
  preserveLineBreaks,
  actions,
}: CollapsibleTextProps) {
  const textId = useId();
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  // unknown until the text is measured, and cut until then, so nothing below it is placed by the full text
  const [fits, setFits] = useState<boolean>();
  const overflows = fits === false;
  const stopReveal = useRef<() => void>(null);
  useEffect(() => () => stopReveal.current?.(), []);

  useLayoutEffect(() => {
    const paragraph = textRef.current;
    if (!paragraph) return;

    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(paragraph).lineHeight);
      // scrollHeight rounds to whole pixels, even when line height is fractional
      setFits(
        paragraph.scrollHeight <= Math.round(COLLAPSED_LINES * lineHeight),
      );
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    const fonts = document.fonts;
    fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      fonts?.removeEventListener("loadingdone", measure);
    };
  }, [text]);

  useImperativeHandle(
    ref,
    () => ({
      openIfClamped() {
        if (!overflows || expanded) return false;
        // commit the linked text before the caller needs to find it
        flushSync(() => setExpanded(true));
        return true;
      },
    }),
    [expanded, overflows],
  );

  const toggle = overflows && (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      css={touchTarget}
      ps={actions ? "0" : undefined}
      aria-expanded={expanded}
      aria-controls={textId}
      onClick={(event) => {
        setExpanded((open) => !open);
        // a key press keeps the button it moves in view; a pointer press leaves the page where it was
        if (event.detail !== 0) return;
        stopReveal.current?.();
        stopReveal.current = keepFocusInView(event.currentTarget);
      }}
    >
      {expanded ? "Show less" : "Read more"}
    </Button>
  );

  return (
    <>
      <Text
        id={textId}
        ref={textRef}
        w="full"
        lineHeight="moderate"
        // the cut also hides what reaches outside the text, such as a link's focus ring
        lineClamp={fits || expanded ? undefined : COLLAPSED_LINES}
        whiteSpace={preserveLineBreaks ? "pre-wrap" : undefined}
      >
        {linkedText && (expanded || !overflows) ? linkedText : text}
      </Text>
      {actions ? (
        <Flex w="full" wrap="wrap" gapX="3" gapY="1" align="center">
          {toggle}
          {actions}
        </Flex>
      ) : (
        toggle
      )}
    </>
  );
}
