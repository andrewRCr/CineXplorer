import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { Button, Flex, Text } from "@chakra-ui/react";
import { clearedFilters } from "@/constants/browseDefaults";
import { onTouch, pressArea, pressRoom } from "@/theme/touch-target";
import type { BrowseParams, BrowseParamsChange } from "@/types/browseTypes";
import { countActiveParams } from "@/utilities/browseParamUtils";
import type { CatalogWindow } from "@/utilities/catalogWindow";
import {
  filterLabels,
  filterValue,
  pageFilters,
  type FilterName,
} from "@/utilities/filterValues";
import FilterChoices from "./FilterChoices";
import FilterPopover from "./FilterPopover";
import SortDropdown from "./SortDropdown";

const widths: Record<FilterName, number> = {
  genre: 41.25,
  year: 32.5,
  rating: 22.5,
  certification: 25,
  language: 41.25,
};

interface WideFilterRowProps {
  sortMenu: Pick<ComponentProps<typeof SortDropdown>, "open" | "onOpenChange">;
  browseParams: BrowseParams;
  onBrowseParamsChange: (change: BrowseParamsChange) => void;
  releaseWindow: CatalogWindow | null;
  pageSource?: string;
}

export default function WideFilterRow({
  sortMenu,
  browseParams,
  onBrowseParamsChange,
  releaseWindow,
  pageSource,
}: WideFilterRowProps) {
  const [openFilter, setOpenFilter] = useState<FilterName | null>(null);
  const controls = useRef<HTMLDivElement>(null);
  const sortLabel = useRef<HTMLParagraphElement>(null);
  const labelId = useId();
  const active = countActiveParams(browseParams) > 0;

  useLayoutEffect(() => {
    const row = controls.current;
    const label = sortLabel.current;
    if (!row || !label) return;

    // the space before the sort menu's words goes first, then the words, then the row wraps. the hidden words stay
    // measurable, so they can come back as soon as there is room
    const measure = () => {
      const gap = parseFloat(getComputedStyle(row).columnGap);
      const hidden = row.hasAttribute("data-hide-sort-label");
      const labelRoom = label.getBoundingClientRect().width + gap;
      const needed = Array.from(row.children).reduce(
        (sum, control) => sum + control.getBoundingClientRect().width,
        gap * (row.children.length - 1) + (hidden ? labelRoom : 0),
      );
      const room = row.getBoundingClientRect().width - needed;
      row.toggleAttribute("data-hide-sort-label", room < 0);
      row.style.setProperty("--sort-room", `${Math.max(0, room)}px`);
    };

    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [row, label, ...row.children])
      observer.observe(element);
    return () => observer.disconnect();
  }, [browseParams, releaseWindow]);

  return (
    <Flex
      ref={controls}
      align="center"
      justify="center"
      wrap="wrap"
      columnGap="2"
      rowGap="2"
      py="2"
      css={onTouch({
        py: `max(0.5rem, ${pressRoom("2rem")})`,
        rowGap: "max(0.5rem, 48px - 2rem)",
      })}
    >
      {pageFilters(releaseWindow).map((filter) => {
        const name = filterLabels[filter];
        const value = filterValue(filter, browseParams);
        return (
          <FilterPopover
            key={filter}
            name={name}
            width={widths[filter]}
            words={value?.words ?? name}
            active={value !== null}
            controlLabel={value ? `${name}: ${value.words}` : name}
            description={
              value && value.all !== value.words ? value.all : undefined
            }
            open={openFilter === filter}
            controls={controls}
            onOpenChange={(open) =>
              setOpenFilter((current) =>
                open ? filter : current === filter ? null : current,
              )
            }
          >
            <FilterChoices
              filter={filter}
              browseParams={browseParams}
              onChange={onBrowseParamsChange}
              layout="grid"
            />
          </FilterPopover>
        );
      })}
      <Button
        type="button"
        variant="ghost"
        color="destructive"
        _hover={{ color: "destructive", bg: "tertiary/8" }}
        px="2.5"
        h="8"
        fontSize="sm"
        whiteSpace="nowrap"
        flexShrink="0"
        visibility={active ? "visible" : "hidden"}
        inert={!active}
        css={pressArea()}
        onClick={() => {
          setOpenFilter(null);
          onBrowseParamsChange(clearedFilters());
          controls.current
            ?.querySelector("button")
            ?.focus({ preventScroll: true });
        }}
      >
        Clear all
      </Button>
      <Flex
        align="center"
        flexShrink="0"
        gap="2"
        position="relative"
        ms="min(2.5rem, var(--sort-room, 0px))"
      >
        <Text
          id={labelId}
          ref={sortLabel}
          fontSize="sm"
          color="on-muted"
          whiteSpace="nowrap"
          css={{
            "[data-hide-sort-label] &": {
              position: "absolute",
              visibility: "hidden",
            },
          }}
        >
          Sort by
        </Text>
        <SortDropdown
          {...sortMenu}
          rowLabel={labelId}
          browseParams={browseParams}
          onSortChange={(sortBy) => onBrowseParamsChange({ sortBy })}
          pageSource={pageSource}
        />
      </Flex>
    </Flex>
  );
}
