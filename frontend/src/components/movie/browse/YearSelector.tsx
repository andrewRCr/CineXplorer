import {
  useMemo,
  useLayoutEffect,
  useCallback,
  useImperativeHandle,
  useRef,
} from "react";
import type { FocusEvent, Ref } from "react";
import { Box, Text, HStack } from "@chakra-ui/react";
import { StyledInput } from "@/components/common";
import { debounce } from "lodash";
import useInputDraft from "@/hooks/useInputDraft";

export interface YearSelectorHandle {
  discardUnappliedEdits: () => void;
}

interface YearSelectorProps {
  ref?: Ref<YearSelectorHandle>;
  minYear: string;
  maxYear: string;
  onMinYearChange: (year: string) => void;
  onMaxYearChange: (year: string) => void;
  pageSource?: string;
}

const YearSelector = ({
  ref,
  minYear,
  maxYear,
  onMinYearChange,
  onMaxYearChange,
  pageSource,
}: YearSelectorProps) => {
  // use current year dynamically (will update on component re-render)
  const currentYear = new Date().getFullYear();

  // check if year filter should be disabled due to route constraints
  const isRouteConstrained =
    pageSource === "now-playing" || pageSource === "upcoming";

  // calculate date range for route-constrained pages
  const getDateRangeInfo = () => {
    if (!isRouteConstrained) {
      return {
        text: "",
        startPlaceholder: "1900",
        endPlaceholder: currentYear.toString(),
      };
    }

    const today = new Date();
    const options: Intl.DateTimeFormatOptions = {
      month: "short",
      day: "numeric",
      year: "numeric",
    };

    if (pageSource === "now-playing") {
      // now playing: today - 30 days to today + 5 days
      const startDate = new Date(today);
      startDate.setDate(today.getDate() - 30);
      const endDate = new Date(today);
      endDate.setDate(today.getDate() + 5);
      return {
        text: `${startDate.toLocaleDateString("en-US", options)} - ${endDate.toLocaleDateString("en-US", options)}`,
        startPlaceholder: startDate.getFullYear().toString(),
        endPlaceholder: endDate.getFullYear().toString(),
      };
    } else if (pageSource === "upcoming") {
      // upcoming: today + 5 days to today + 65 days
      const startDate = new Date(today);
      startDate.setDate(today.getDate() + 5);
      const endDate = new Date(today);
      endDate.setDate(today.getDate() + 65);
      return {
        text: `${startDate.toLocaleDateString("en-US", options)} - ${endDate.toLocaleDateString("en-US", options)}`,
        startPlaceholder: startDate.getFullYear().toString(),
        endPlaceholder: endDate.getFullYear().toString(),
      };
    }

    return {
      text: "",
      startPlaceholder: "1900",
      endPlaceholder: currentYear.toString(),
    };
  };

  const dateRangeInfo = getDateRangeInfo();

  // clamp year to valid bounds for better UX
  const clampYear = useCallback(
    (year: string): string => {
      if (!year) return year; // keep empty values
      const num = parseInt(year, 10);
      if (isNaN(num)) {
        // for non-numeric values, clamp to closest valid year
        return "1900"; // default to earliest valid year
      }
      // clamp numeric values to valid range
      if (num < 1900) return "1900";
      if (num > currentYear) return currentYear.toString();
      return year; // already valid
    },
    [currentYear],
  );

  const appliedMinYear = clampYear(minYear);
  const appliedMaxYear = clampYear(maxYear);
  const [localMinYear, setLocalMinYear] = useInputDraft(
    appliedMinYear,
    JSON.stringify([minYear, currentYear]),
  );
  const [localMaxYear, setLocalMaxYear] = useInputDraft(
    appliedMaxYear,
    JSON.stringify([maxYear, currentYear]),
  );

  // validate year input
  const isValidYear = useCallback(
    (year: string): boolean => {
      if (!year) return true; // empty is valid (clears filter)
      const num = parseInt(year, 10);
      return (
        !isNaN(num) && year.length === 4 && num >= 1900 && num <= currentYear
      );
    },
    [currentYear],
  );

  // debounced update functions - only call parent when we have valid input
  const debouncedMinYearUpdate = useMemo(
    () =>
      debounce((year: string) => {
        if (isValidYear(year)) {
          onMinYearChange(year);
        }
      }, 500),
    [onMinYearChange, isValidYear],
  );

  const debouncedMaxYearUpdate = useMemo(
    () =>
      debounce((year: string) => {
        if (isValidYear(year)) {
          onMaxYearChange(year);
        }
      }, 500),
    [onMaxYearChange, isValidYear],
  );

  // blur can run synchronously after a caller discards, before React renders
  const discarded = useRef(false);
  const handleFocus = () => {
    discarded.current = false;
  };
  useImperativeHandle(ref, () => ({
    discardUnappliedEdits() {
      discarded.current = true;
      debouncedMinYearUpdate.cancel();
      debouncedMaxYearUpdate.cancel();
      setLocalMinYear(appliedMinYear);
      setLocalMaxYear(appliedMaxYear);
    },
  }));

  // handle input changes
  const handleMinYearChange = (value: string) => {
    // prevent input beyond 4 characters
    if (value.length > 4) return;

    discarded.current = false;
    setLocalMinYear(value);

    // if empty, update immediately to clear filter
    if (value === "") {
      debouncedMinYearUpdate.cancel();
      onMinYearChange("");
    } else {
      // otherwise, debounce the update
      debouncedMinYearUpdate(value);
    }
  };

  const handleMaxYearChange = (value: string) => {
    // prevent input beyond 4 characters
    if (value.length > 4) return;

    discarded.current = false;
    setLocalMaxYear(value);

    // if empty, update immediately to clear filter
    if (value === "") {
      debouncedMaxYearUpdate.cancel();
      onMaxYearChange("");
    } else {
      // otherwise, debounce the update
      debouncedMaxYearUpdate(value);
    }
  };

  // handle blur events to clamp invalid values for better UX
  const handleMinYearBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (discarded.current) return;
    if (!event.relatedTarget && event.currentTarget.closest("[inert]")) {
      debouncedMinYearUpdate.cancel();
      setLocalMinYear(appliedMinYear);
      return;
    }
    if (localMinYear && !isValidYear(localMinYear)) {
      const clampedValue = clampYear(localMinYear);
      setLocalMinYear(clampedValue);
      // cancel any pending debounced update and send the clamped value immediately
      debouncedMinYearUpdate.cancel();
      if (clampedValue && isValidYear(clampedValue)) {
        onMinYearChange(clampedValue);
      }
    }
  };

  const handleMaxYearBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (discarded.current) return;
    if (!event.relatedTarget && event.currentTarget.closest("[inert]")) {
      debouncedMaxYearUpdate.cancel();
      setLocalMaxYear(appliedMaxYear);
      return;
    }
    if (localMaxYear && !isValidYear(localMaxYear)) {
      const clampedValue = clampYear(localMaxYear);
      setLocalMaxYear(clampedValue);
      // cancel any pending debounced update and send the clamped value immediately
      debouncedMaxYearUpdate.cancel();
      if (clampedValue && isValidYear(clampedValue)) {
        onMaxYearChange(clampedValue);
      }
    }
  };

  // an applied value replaces that field's draft and its pending update
  useLayoutEffect(
    () => () => debouncedMinYearUpdate.cancel(),
    [debouncedMinYearUpdate, minYear],
  );
  useLayoutEffect(
    () => () => debouncedMaxYearUpdate.cancel(),
    [debouncedMaxYearUpdate, maxYear],
  );

  const routeLabel =
    pageSource === "now-playing"
      ? "In theaters"
      : pageSource === "upcoming"
        ? "Coming soon"
        : "";

  return (
    <Box>
      <Text fontSize="sm" fontWeight="medium" mb={2} color="foreground">
        Release Year
        {isRouteConstrained && (
          <Text as="span" color="on-muted" ml={1}>
            ({routeLabel})
          </Text>
        )}
      </Text>
      <HStack gap={2} align="center">
        <StyledInput
          placeholder={dateRangeInfo.startPlaceholder}
          value={isRouteConstrained ? "" : localMinYear}
          onChange={(e) => handleMinYearChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleMinYearBlur}
          type="number"
          min="1900"
          max={currentYear}
          w="85px"
          h="32px"
          minH="32px"
          borderRadius="4px"
          // active filter indication: primary color when year has value
          color={localMinYear && !isRouteConstrained ? "primary" : "foreground"}
          borderColor={
            localMinYear && !isValidYear(localMinYear)
              ? "destructive"
              : undefined
          }
          _invalid={{
            borderColor: "destructive",
            boxShadow: "0 0 0 1px var(--chakra-colors-destructive)",
          }}
          disabled={isRouteConstrained}
          cursor={isRouteConstrained ? "not-allowed" : "text"}
        />
        <Text fontSize="sm" color="on-muted">
          to
        </Text>
        <StyledInput
          placeholder={dateRangeInfo.endPlaceholder}
          value={isRouteConstrained ? "" : localMaxYear}
          onChange={(e) => handleMaxYearChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleMaxYearBlur}
          type="number"
          min="1900"
          max={currentYear}
          w="85px"
          h="32px"
          minH="32px"
          borderRadius="4px"
          // active filter indication: primary color when year has value
          color={localMaxYear && !isRouteConstrained ? "primary" : "foreground"}
          borderColor={
            localMaxYear && !isValidYear(localMaxYear)
              ? "destructive"
              : undefined
          }
          _invalid={{
            borderColor: "destructive",
            boxShadow: "0 0 0 1px var(--chakra-colors-destructive)",
          }}
          disabled={isRouteConstrained}
          cursor={isRouteConstrained ? "not-allowed" : "text"}
        />
      </HStack>
      {isRouteConstrained && (
        <Text fontSize="xs" color="on-muted" mt={1}>
          Showing: {dateRangeInfo.text}
        </Text>
      )}
    </Box>
  );
};

export default YearSelector;
