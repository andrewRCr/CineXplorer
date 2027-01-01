import { useState } from "react";
import { Box, Flex, Text, chakra } from "@chakra-ui/react";
import { LuChevronDown } from "react-icons/lu";
import type { BrowseParams, BrowseParamsChange } from "@/types/browseTypes";
import {
  filterLabels,
  filterValue,
  type FilterName,
} from "@/utilities/filterValues";
import FilterChoices, { filterChoiceInset } from "./FilterChoices";

export interface FilterRowsProps {
  filters: FilterName[];
  browseParams: BrowseParams;
  onChange: (change: BrowseParamsChange) => void;
}

export default function FilterRows({
  filters,
  browseParams,
  onChange,
}: FilterRowsProps) {
  const [expanded, setExpanded] = useState<FilterName | null>(null);

  return filters.map((filter) => {
    const open = expanded === filter;
    const value = filterValue(filter, browseParams);

    return (
      <Box key={filter} borderTopWidth="1px" borderColor="border-strong-01">
        <chakra.button
          type="button"
          className="group"
          aria-expanded={open}
          onClick={() => setExpanded(open ? null : filter)}
          display="flex"
          alignItems="center"
          gap="3"
          w="full"
          minH="max(48px, 3.25rem)"
          py="2"
          textAlign="start"
          cursor="pointer"
          borderRadius="md"
          focusVisibleRing="outside"
          scrollMargin="1"
          focusRingColor="ring"
          _hover={{ bg: "tertiary/8" }}
        >
          <Flex as="span" flex="1" minW="0" wrap="wrap" columnGap="3">
            <Text as="span" fontWeight="semibold">
              {filterLabels[filter]}
            </Text>
            <Text
              as="span"
              ms="auto"
              textAlign="end"
              fontSize="sm"
              color={value ? "foreground" : "on-muted"}
              // the muted color is too faint on the pointer's tint in one palette
              _groupHover={{ color: "foreground" }}
            >
              {value?.all ?? "Any"}
            </Text>
          </Flex>
          <chakra.span
            display="flex"
            flexShrink="0"
            fontSize="lg"
            color="on-muted"
            transform={open ? "rotate(180deg)" : undefined}
            transitionProperty="transform"
            transitionDuration="fast"
            _motionReduce={{ transitionDuration: "0s" }}
          >
            <LuChevronDown aria-hidden="true" />
          </chakra.span>
        </chakra.button>
        {open && (
          <Box
            mx={`calc(-1 * ${filterChoiceInset})`}
            pb="3"
            animationName="fade-in"
            animationDuration="fast"
            _motionReduce={{ animation: "none" }}
          >
            <FilterChoices
              filter={filter}
              browseParams={browseParams}
              onChange={onChange}
              layout="room"
            />
          </Box>
        )}
      </Box>
    );
  });
}
