import { useLayoutEffect, useImperativeHandle, useMemo, useRef } from "react";
import type { FocusEvent, Ref } from "react";
import { Box, Text, HStack } from "@chakra-ui/react";
import { StyledInput } from "@/components/common";
import { debounce } from "lodash";
import useInputDraft from "@/hooks/useInputDraft";

export interface RatingSelectorHandle {
  discardUnappliedEdits: () => void;
}

interface RatingSelectorProps {
  ref?: Ref<RatingSelectorHandle>;
  minRating: string;
  maxRating: string;
  onMinRatingChange: (rating: string) => void;
  onMaxRatingChange: (rating: string) => void;
}

// validate rating input (0-10 TMDB scale with decimals)
const isValidRating = (rating: string): boolean => {
  if (!rating) return true; // empty is valid (clears filter)
  const num = parseFloat(rating);
  // allow 1-3 characters max (e.g., "7", "7.5", "10").
  // this prevents excessive decimal places like "7.123".
  if (rating.length > 3) return false;
  return !isNaN(num) && num >= 0 && num <= 10;
};

const RatingSelector = ({
  ref,
  minRating,
  maxRating,
  onMinRatingChange,
  onMaxRatingChange,
}: RatingSelectorProps) => {
  const [localMinRating, setLocalMinRating] = useInputDraft(minRating);
  const [localMaxRating, setLocalMaxRating] = useInputDraft(maxRating);

  // check if min/max relationship is logical
  const hasLogicalRange = (): boolean => {
    if (!localMinRating || !localMaxRating) return true;
    const min = parseFloat(localMinRating);
    const max = parseFloat(localMaxRating);
    return min <= max;
  };

  // clamp rating to valid bounds for better UX
  const clampRating = (rating: string): string => {
    if (!rating) return rating; // keep empty values
    const num = parseFloat(rating);
    if (isNaN(num)) {
      // for non-numeric values, clear the field instead of setting to 0
      return "";
    }
    // clamp numeric values to valid range (0-10 scale)
    if (num < 0) return "0";
    if (num > 10) return "10";
    // round to 1 decimal place for cleaner UX
    return (Math.round(num * 10) / 10).toString();
  };

  // debounced update functions with validation (no conversion needed)
  const debouncedMinRatingUpdate = useMemo(
    () =>
      debounce((rating: string) => {
        if (isValidRating(rating)) {
          onMinRatingChange(rating);
        }
      }, 500), // consistent with YearSelector debounce
    [onMinRatingChange],
  );

  const debouncedMaxRatingUpdate = useMemo(
    () =>
      debounce((rating: string) => {
        if (isValidRating(rating)) {
          onMaxRatingChange(rating);
        }
      }, 500),
    [onMaxRatingChange],
  );

  // blur can run synchronously after a caller discards, before React renders
  const discarded = useRef(false);
  const handleFocus = () => {
    discarded.current = false;
  };
  useImperativeHandle(ref, () => ({
    discardUnappliedEdits() {
      discarded.current = true;
      debouncedMinRatingUpdate.cancel();
      debouncedMaxRatingUpdate.cancel();
      setLocalMinRating(minRating);
      setLocalMaxRating(maxRating);
    },
  }));

  // handle input changes
  const handleMinRatingChange = (value: string) => {
    // prevent input beyond 3 characters
    if (value.length > 3) return;

    discarded.current = false;
    setLocalMinRating(value);

    if (value === "") {
      debouncedMinRatingUpdate.cancel();
      onMinRatingChange("");
    } else {
      debouncedMinRatingUpdate(value);
    }
  };

  const handleMaxRatingChange = (value: string) => {
    // prevent input beyond 3 characters
    if (value.length > 3) return;

    discarded.current = false;
    setLocalMaxRating(value);

    // if empty, update immediately to clear filter
    if (value === "") {
      debouncedMaxRatingUpdate.cancel();
      onMaxRatingChange("");
    } else {
      debouncedMaxRatingUpdate(value);
    }
  };

  // handle blur events to clamp invalid values for better UX
  const handleMinRatingBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (discarded.current) return;
    if (!event.relatedTarget && event.currentTarget.closest("[inert]")) {
      debouncedMinRatingUpdate.cancel();
      setLocalMinRating(minRating);
      return;
    }
    if (localMinRating && !isValidRating(localMinRating)) {
      const clampedValue = clampRating(localMinRating);
      setLocalMinRating(clampedValue);
      // cancel any pending debounced update and send the clamped value immediately
      debouncedMinRatingUpdate.cancel();
      // always update parent state, even if clamped to empty string.
      // this ensures visual state matches filter state.
      if (
        clampedValue === "" ||
        (clampedValue && isValidRating(clampedValue))
      ) {
        onMinRatingChange(clampedValue);
      }
    }
  };

  const handleMaxRatingBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (discarded.current) return;
    if (!event.relatedTarget && event.currentTarget.closest("[inert]")) {
      debouncedMaxRatingUpdate.cancel();
      setLocalMaxRating(maxRating);
      return;
    }
    if (localMaxRating && !isValidRating(localMaxRating)) {
      const clampedValue = clampRating(localMaxRating);
      setLocalMaxRating(clampedValue);
      // cancel any pending debounced update and send the clamped value immediately
      debouncedMaxRatingUpdate.cancel();
      // always update parent state, even if clamped to empty string.
      // this ensures visual state matches filter state.
      if (
        clampedValue === "" ||
        (clampedValue && isValidRating(clampedValue))
      ) {
        onMaxRatingChange(clampedValue);
      }
    }
  };

  // an applied value replaces that field's draft and its pending update
  useLayoutEffect(
    () => () => debouncedMinRatingUpdate.cancel(),
    [debouncedMinRatingUpdate, minRating],
  );
  useLayoutEffect(
    () => () => debouncedMaxRatingUpdate.cancel(),
    [debouncedMaxRatingUpdate, maxRating],
  );
  return (
    <Box>
      <Text fontSize="sm" fontWeight="medium" mb={2} color="foreground">
        Average Rating
      </Text>
      <HStack gap={2} align="center">
        <StyledInput
          placeholder="0.0"
          value={localMinRating}
          onChange={(e) => handleMinRatingChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleMinRatingBlur}
          type="number"
          min="0"
          max="10"
          step="0.1"
          w="70px"
          h="32px"
          minH="32px"
          borderRadius="4px"
          // active filter indication: primary color when rating has value
          color={localMinRating ? "primary" : "foreground"}
          borderColor={
            (localMinRating && !isValidRating(localMinRating)) ||
            !hasLogicalRange()
              ? "destructive"
              : undefined
          }
          _invalid={{
            borderColor: "destructive",
            boxShadow: "0 0 0 1px var(--chakra-colors-destructive)",
          }}
        />
        <Text fontSize="sm" color="on-muted">
          to
        </Text>
        <StyledInput
          placeholder="10"
          value={localMaxRating}
          onChange={(e) => handleMaxRatingChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleMaxRatingBlur}
          type="number"
          min="0"
          max="10"
          step="0.1"
          w="70px"
          h="32px"
          minH="32px"
          borderRadius="4px"
          // active filter indication: primary color when rating has value
          color={localMaxRating ? "primary" : "foreground"}
          borderColor={
            (localMaxRating && !isValidRating(localMaxRating)) ||
            !hasLogicalRange()
              ? "destructive"
              : undefined
          }
          _invalid={{
            borderColor: "destructive",
            boxShadow: "0 0 0 1px var(--chakra-colors-destructive)",
          }}
        />
      </HStack>
    </Box>
  );
};

export default RatingSelector;
