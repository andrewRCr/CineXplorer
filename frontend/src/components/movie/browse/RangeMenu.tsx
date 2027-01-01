import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Select, createListCollection, useSelect } from "@chakra-ui/react";
import { filterRatings, filterYears } from "@/constants/filterBounds";
import { touchTarget } from "@/theme/touch-target";
import {
  browseSelectTriggerProps,
  BROWSE_SELECT_MAX_HEIGHT,
  BROWSE_SELECT_TRIGGER_CSS,
} from "./selectStyles";

interface RangeMenuProps {
  filter: "year" | "rating";
  end: "from" | "to";
  value: string;
  other: string;
  onChange: (value: string) => void;
}

const ANY = "any";

/** how long what was typed still counts with the next key, as in a browser's own menu (ms) */
const TYPING_PAUSE = 1000;

const isTyped = ({ key, ctrlKey, metaKey, altKey }: KeyboardEvent) =>
  key.length === 1 && key !== " " && !ctrlKey && !metaKey && !altKey;

export default function RangeMenu({
  filter,
  end,
  value,
  other,
  onChange,
}: RangeMenuProps) {
  const [placement, setPlacement] = useState<"top-start" | "bottom-start">();
  const trigger = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<HTMLElement | null>(null);
  const attachTrigger = useCallback((button: HTMLButtonElement | null) => {
    trigger.current = button;
    setDialog(button?.closest<HTMLElement>('[role="dialog"]') ?? null);
  }, []);
  const modal = dialog?.getAttribute("aria-modal") === "true" ? dialog : null;
  const drawn = useRef<HTMLDivElement>(null);
  // every render hands over the same list again, and only a new one takes focus
  const focusOnce = useCallback((list: HTMLDivElement | null) => {
    if (!list || list === drawn.current) return;
    drawn.current = list;
    list.focus({ preventScroll: true });
  }, []);
  const markedOnOpening = useRef<string | null>(null);
  const typed = useRef({ text: "", at: 0 });
  const collection = useMemo(() => {
    const years = filterYears();
    const { lowest, highest, step } =
      filter === "year"
        ? { lowest: years.first, highest: years.current, step: 1 }
        : filterRatings;
    const bound = Number(other);
    const values = new Set<number>();
    for (let option = highest; option >= lowest; option -= step) {
      if (!other || (end === "from" ? option <= bound : option >= bound)) {
        values.add(option);
      }
    }
    if (value) values.add(Number(value));
    return createListCollection({
      items: [
        { value: ANY, label: "Any" },
        ...Array.from(values)
          .sort((a, b) => b - a)
          .map((option) => ({
            value: value && option === Number(value) ? value : String(option),
            label: String(option),
          })),
      ],
    });
  }, [filter, end, value, other]);

  const select = useSelect({
    collection,
    value: [value || ANY],
    open: placement !== undefined,
    positioning: {
      placement: placement ?? "bottom-start",
      strategy: "fixed",
      boundary: modal ? [modal] : [],
      flip: false,
      sameWidth: true,
      gutter: 2,
    },
    onOpenChange: ({ open }) => {
      if (!open) {
        typed.current = { text: "", at: 0 };
        setPlacement(undefined);
        return;
      }
      const button = trigger.current;
      if (!button) return;
      const { top, bottom } = button.getBoundingClientRect();
      const viewport = button.ownerDocument.defaultView?.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportBottom =
        viewportTop +
        (viewport?.height ?? button.ownerDocument.documentElement.clientHeight);
      const dialogBounds = modal?.getBoundingClientRect();
      const above =
        top - Math.max(viewportTop, dialogBounds?.top ?? viewportTop);
      const below =
        Math.min(viewportBottom, dialogBounds?.bottom ?? viewportBottom) -
        bottom;
      setPlacement(above > below ? "top-start" : "bottom-start");
    },
    onValueChange: ({ value: [next] }) => {
      if (next) onChange(next === ANY ? "" : next);
    },
  });

  useLayoutEffect(() => {
    const marked = markedOnOpening.current;
    if (!select.open || marked === null) return;
    markedOnOpening.current = null;
    select.setHighlightValue(marked);
  }, [select]);

  // the library forgets what was typed after 350ms, too soon for a year typed a digit at a time. times are those of
  // the presses, which a page slow to draw doesn't stretch.
  const findTyped = ({ key, timeStamp }: KeyboardEvent) => {
    const { text, at } = typed.current;
    const find = (start: string) =>
      collection.items.find(({ label }) =>
        label.toLowerCase().startsWith(start.toLowerCase()),
      )?.value;
    const longer = timeStamp - at < TYPING_PAUSE ? text + key : key;
    const found = find(longer);
    typed.current = { text: found ? longer : key, at: timeStamp };
    return found ?? find(key);
  };

  const onListKeyDown = (event: KeyboardEvent) => {
    if (!isTyped(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const found = findTyped(event);
    if (found) select.setHighlightValue(found);
  };

  const onTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    // the list takes focus as it is drawn, so a quick second key can still come here
    if (select.open) {
      onListKeyDown(event);
      return;
    }
    const { key } = event;
    if (["Home", "End", "ArrowLeft", "ArrowRight"].includes(key)) {
      event.preventDefault();
      return;
    }
    if (
      isTyped(event) ||
      ["Enter", " ", "ArrowUp", "ArrowDown"].includes(key)
    ) {
      event.preventDefault();
      markedOnOpening.current =
        (isTyped(event) && findTyped(event)) || value || ANY;
      select.setOpen(true);
    }
  };

  const list = (
    <Select.Positioner>
      <Select.Content
        ref={focusOnce}
        onKeyDownCapture={onListKeyDown}
        maxH={BROWSE_SELECT_MAX_HEIGHT}
        bg={dialog ? "layer-03" : undefined}
        _motionReduce={dialog ? { animation: "none" } : undefined}
      >
        {collection.items.map((item) => (
          <Select.Item key={item.value} item={item} minH="8" css={touchTarget}>
            <Select.ItemText>{item.label}</Select.ItemText>
            <Select.ItemIndicator />
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Positioner>
  );

  return (
    // a list of years is long, so it is drawn only while it is open
    <Select.RootProvider value={select} lazyMount unmountOnExit>
      <Select.Label srOnly>
        {end === "from" ? "From" : "To"} {filter}
      </Select.Label>
      <Select.Trigger
        ref={attachTrigger}
        {...browseSelectTriggerProps("field-03")}
        borderColor="border-strong-02"
        h="8"
        minH="8"
        fontSize="sm"
        css={[
          BROWSE_SELECT_TRIGGER_CSS,
          {
            paddingInline: "0.375rem",
            gap: "1",
            "& [data-part='indicator']": { width: "1rem", flexShrink: 0 },
          },
          touchTarget,
        ]}
        onKeyDownCapture={onTriggerKeyDown}
      >
        <Select.ValueText />
        <Select.Indicator />
      </Select.Trigger>
      {/* keep the list inside its dialog and outside the scrolling rows */}
      {dialog ? createPortal(list, dialog) : list}
    </Select.RootProvider>
  );
}
