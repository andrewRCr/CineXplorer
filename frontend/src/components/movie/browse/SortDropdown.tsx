import { useId, useMemo, type ComponentProps } from "react";
import { Box, Text, Select, createListCollection } from "@chakra-ui/react";
import { getAvailableSortOptions } from "@/utilities/sortAvailabilityUtils";
import type { BrowseParams } from "@/types/browseTypes";
import { pressArea, touchTarget } from "@/theme/touch-target";
import {
  browseSelectTriggerProps,
  BROWSE_SELECT_MAX_HEIGHT,
  BROWSE_SELECT_TRIGGER_CSS,
} from "./selectStyles";

const SORT_WIDTH = "170px";

interface SortDropdownProps extends Pick<
  ComponentProps<typeof Select.Root>,
  "open" | "onOpenChange"
> {
  browseParams: BrowseParams;
  onSortChange: (sortBy: BrowseParams["sortBy"]) => void;
  pageSource?: string;
  compact?: boolean;
  rowLabel?: string;
}

const SortDropdown = ({
  browseParams,
  onSortChange,
  pageSource,
  compact = false,
  rowLabel,
  open,
  onOpenChange,
}: SortDropdownProps) => {
  const labelId = useId();
  const wide = rowLabel !== undefined;
  const fitWords = compact || wide;
  const currentSortValue = browseParams.sortBy;

  // get available sort options based on language (hides title sorts for non-Latin)
  const availableSortOptions = useMemo(
    () => getAvailableSortOptions(browseParams.language),
    [browseParams.language],
  );

  // disable "Highest Rated" in Upcoming view - upcoming movies have few/no votes,
  // so the STRICT vote threshold (200) filters out everything
  const sortCollection = useMemo(
    () =>
      createListCollection({
        items: availableSortOptions.map((option) => ({
          label: option.label,
          value: option.value,
          disabled:
            option.value === "vote_average.desc" && pageSource === "upcoming",
        })),
      }),
    [availableSortOptions, pageSource],
  );

  return (
    <>
      {!wide &&
        (compact ? (
          <Text id={labelId} srOnly>
            Sort by
          </Text>
        ) : (
          <>
            <Box width="20px" flexShrink={0} />
            <Text
              id={labelId}
              fontSize="sm"
              fontWeight="400"
              fontFamily="body"
              color="on-muted"
              alignSelf="center"
              flexShrink={0}
              mr={2}
            >
              Sort by
            </Text>
          </>
        ))}

      {/* sort dropdown */}
      <Box
        position="relative"
        {...(compact && { bg: "layer-01", borderRadius: "4px" })}
      >
        <Select.Root
          open={open}
          onOpenChange={onOpenChange}
          ids={{ label: rowLabel ?? labelId }}
          collection={sortCollection}
          value={[currentSortValue]}
          onValueChange={(details) => {
            const selected = sortCollection.find(details.value[0] ?? "");
            if (selected) onSortChange(selected.value);
          }}
          positioning={{
            placement: compact ? "bottom-end" : "bottom-start",
            gutter: 2,
          }}
        >
          <Select.Trigger
            w={fitWords ? "max-content" : SORT_WIDTH}
            {...browseSelectTriggerProps()}
            borderRadius="4px"
            {...(compact && {
              h: "10",
              minH: "10",
              minW: "7.5rem",
              fontSize: "sm",
            })}
            {...(wide && { h: "8", minH: "8", fontSize: "sm" })}
            css={[
              BROWSE_SELECT_TRIGGER_CSS,
              fitWords && pressArea(),
              wide && {
                padding: "0.375rem 0.75rem",
                gap: "1.5",
                "& [data-part=indicator]": {
                  w: "1rem",
                  h: "1rem",
                  flexShrink: "0",
                },
              },
              compact && {
                paddingInline: "0.375rem",
                "@container (width >= 17.5rem)": { paddingInline: "0.75rem" },
                gap: "1",
                "& [data-part='indicator']": {
                  w: "1rem",
                  h: "1rem",
                  flexShrink: "0",
                },
              },
            ]}
          >
            <Select.ValueText
              placeholder="Sort by"
              {...(fitWords && {
                lineClamp: "none",
                maxW: "full",
                whiteSpace: "nowrap",
              })}
            />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Positioner>
            <Select.Content
              w={fitWords ? "max-content" : SORT_WIDTH}
              minW={fitWords ? "8rem" : undefined}
              maxH={BROWSE_SELECT_MAX_HEIGHT}
            >
              {sortCollection.items.map((item) => {
                const isDisabled = item.disabled === true;
                return (
                  <Select.Item
                    key={item.value}
                    item={item}
                    css={touchTarget}
                    fontSize={fitWords ? "sm" : undefined}
                    minH={wide ? "8" : undefined}
                    fontStyle={isDisabled ? "italic" : "normal"}
                  >
                    {item.label}
                    <Select.ItemIndicator />
                  </Select.Item>
                );
              })}
            </Select.Content>
          </Select.Positioner>
        </Select.Root>
      </Box>
    </>
  );
};

export default SortDropdown;
