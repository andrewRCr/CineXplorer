import { useId, useMemo } from "react";
import { Box, Text, Select, createListCollection } from "@chakra-ui/react";
import { getAvailableSortOptions } from "@/utilities/sortAvailabilityUtils";
import type { BrowseParams } from "@/types/browseTypes";
import { touchTarget } from "@/theme/touch-target";
import {
  browseSelectTriggerProps,
  BROWSE_SELECT_MAX_HEIGHT,
  BROWSE_SELECT_TRIGGER_CSS,
} from "./selectStyles";

const SORT_WIDTH = "170px";

interface SortDropdownProps {
  browseParams: BrowseParams;
  onSortChange: (sortBy: string) => void;
  pageSource?: string;
}

const SortDropdown = ({
  browseParams,
  onSortChange,
  pageSource,
}: SortDropdownProps) => {
  const labelId = useId();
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
      {/* spacer to separate filters from sort */}
      <Box width="20px" flexShrink={0} />

      {/* sort by label */}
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

      {/* sort dropdown */}
      <Box position="relative">
        <Select.Root
          ids={{ label: labelId }}
          collection={sortCollection}
          value={[currentSortValue]}
          onValueChange={(details) => {
            if (details.value[0]) {
              onSortChange(details.value[0]);
            }
          }}
          positioning={{ placement: "bottom-start", gutter: 2 }}
        >
          <Select.Trigger
            w={SORT_WIDTH}
            {...browseSelectTriggerProps()}
            borderRadius="4px"
            // DESIGN: uses button-outline (not input) for visual consistency with adjacent filter dropdowns
            css={BROWSE_SELECT_TRIGGER_CSS}
          >
            <Select.ValueText placeholder="Sort by" />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Positioner>
            <Select.Content w={SORT_WIDTH} maxH={BROWSE_SELECT_MAX_HEIGHT}>
              {sortCollection.items.map((item) => {
                const isDisabled = item.disabled === true;
                return (
                  <Select.Item
                    key={item.value}
                    item={item}
                    css={touchTarget}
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
