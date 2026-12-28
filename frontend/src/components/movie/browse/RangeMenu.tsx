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
  const content = useRef<HTMLDivElement>(null);
  const openingKey = useRef<string | null>(null);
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
      boundary: dialog ? [dialog] : [],
      flip: false,
      sameWidth: true,
      gutter: 2,
    },
    onOpenChange: ({ open }) => {
      if (!open) {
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
      const dialogBounds = dialog?.getBoundingClientRect();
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
    const list = content.current;
    const key = openingKey.current;
    if (!select.open || !list || key === null) return;
    openingKey.current = null;
    list.focus({ preventScroll: true });
    if (key.length === 1 && key !== " ") {
      // feed the opening character to the list so the select keeps one typeahead buffer
      list.dispatchEvent(
        new window.KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
        }),
      );
    } else {
      select.setHighlightValue(value || ANY);
    }
  }, [select, value]);

  const onClosedKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (select.open || event.defaultPrevented) return;
    const { key } = event;
    if (["Home", "End", "ArrowLeft", "ArrowRight"].includes(key)) {
      event.preventDefault();
      return;
    }
    if (
      ["Enter", "ArrowUp", "ArrowDown"].includes(key) ||
      (key.length === 1 && !event.ctrlKey && !event.metaKey)
    ) {
      event.preventDefault();
      openingKey.current = key;
      select.setOpen(true);
    }
  };

  const list = (
    <Select.Positioner>
      <Select.Content
        ref={content}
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
    <Select.RootProvider value={select}>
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
        onKeyDownCapture={onClosedKeyDown}
      >
        <Select.ValueText />
        <Select.Indicator />
      </Select.Trigger>
      {/* keep the list in the focus trap and outside the scrolling rows */}
      {dialog ? createPortal(list, dialog) : list}
    </Select.RootProvider>
  );
}
