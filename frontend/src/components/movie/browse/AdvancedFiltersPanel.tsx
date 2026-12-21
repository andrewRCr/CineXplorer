import {
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import type { Ref } from "react";
import {
  Box,
  VStack,
  Button,
  HStack,
  Text,
  Select,
  createListCollection,
  Flex,
} from "@chakra-ui/react";
import { FiChevronUp, FiX } from "react-icons/fi";
import GenrePopover from "./GenrePopover";
import YearSelector from "./YearSelector";
import type { YearSelectorHandle } from "./YearSelector";
import RatingSelector from "./RatingSelector";
import type { RatingSelectorHandle } from "./RatingSelector";
import CertificationFilter from "./CertificationFilter";
import { ADVANCED_FILTERS_TOGGLE_ID } from "./advancedFiltersIds";
import { languageOptions } from "@/constants/browseOptions";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import type { BrowseParams } from "@/types/browseTypes";
import { hasActiveFilters } from "@/utilities/browseParamUtils";

export interface AdvancedFiltersPanelHandle {
  discardUnappliedEdits: () => void;
}

interface AdvancedFiltersPanelProps {
  ref?: Ref<AdvancedFiltersPanelHandle>;
  browseParams: BrowseParams;
  onBrowseParamsChange: (
    paramsOrUpdater:
      Partial<BrowseParams> | ((prev: BrowseParams) => BrowseParams),
  ) => void;
  onToggleCollapse?: () => void;
  pageSource?: string;
  /** whether the drawer containing this panel is open (for auto-closing dropdowns) */
  isDrawerOpen?: boolean;
}

const LANGUAGE_WIDTH = "160px";

const AdvancedFiltersPanel = ({
  ref,
  browseParams,
  onBrowseParamsChange,
  onToggleCollapse,
  pageSource,
  isDrawerOpen = true,
}: AdvancedFiltersPanelProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<YearSelectorHandle>(null);
  const ratingRef = useRef<RatingSelectorHandle>(null);
  const discardUnappliedEdits = useCallback(() => {
    yearRef.current?.discardUnappliedEdits();
    ratingRef.current?.discardUnappliedEdits();
  }, []);
  useImperativeHandle(ref, () => ({ discardUnappliedEdits }), [
    discardUnappliedEdits,
  ]);
  const languageLabelId = useId();
  const languageCollection = useMemo(
    () =>
      createListCollection({
        items: languageOptions.map((option) => ({
          label: option.label,
          value: option.value,
        })),
      }),
    [],
  );

  const updateParam = useCallback(
    <K extends keyof BrowseParams>(key: K, value: BrowseParams[K]) => {
      onBrowseParamsChange((prev) => ({
        ...prev,
        [key]: value,
      }));
    },
    [onBrowseParamsChange],
  );

  // a filter commit replaces the URL callback; pending edits keep their timers
  // and apply against the latest committed URL
  const updateParamRef = useRef(updateParam);
  useLayoutEffect(() => {
    updateParamRef.current = updateParam;
  }, [updateParam]);
  const yearAndRatingUpdates = useMemo(
    () => ({
      minYear: (year: string) => updateParamRef.current("minYear", year),
      maxYear: (year: string) => updateParamRef.current("maxYear", year),
      minRating: (rating: string) =>
        updateParamRef.current("minRating", rating),
      maxRating: (rating: string) =>
        updateParamRef.current("maxRating", rating),
    }),
    [],
  );

  // clear filters but preserve sort (sort is user preference, not a filter)
  const clearFilters = useCallback(() => {
    discardUnappliedEdits();
    onBrowseParamsChange({
      ...DEFAULT_BROWSE_PARAMS,
      sortBy: browseParams.sortBy, // preserve current sort preference
    });
  }, [discardUnappliedEdits, onBrowseParamsChange, browseParams.sortBy]);

  // use hasActiveFilters (excludes sort) for button visibility
  const hasActiveParams = hasActiveFilters(browseParams);

  const collapseFromPanel = () => {
    const panel = panelRef.current;
    const doc = panel?.ownerDocument;
    if (panel && doc && panel.contains(doc.activeElement)) {
      doc.getElementById(ADVANCED_FILTERS_TOGGLE_ID)?.focus({
        preventScroll: true,
      });
    }
    onToggleCollapse?.();
  };

  // drawer layout: compact 3-row design
  // row 1: Genres (full) | Certifications
  // row 2: Language | Year range | Rating range
  // row 3: Clear/Collapse buttons (right-aligned)
  return (
    <VStack ref={panelRef} gap={2} align="center" w="100%">
      {/* row 1: Genres + Certifications side by side */}
      <Flex gap={6} wrap="wrap" align="flex-start" justify="center">
        <GenrePopover
          selectedGenres={browseParams.genres}
          onChange={(genres) => updateParam("genres", genres)}
          isOpen={isDrawerOpen}
        />

        <CertificationFilter
          selectedCertifications={browseParams.certifications}
          onChange={(certifications) =>
            updateParam("certifications", certifications)
          }
        />
      </Flex>

      {/* row 2: Language, Year, Rating */}
      <Flex gap={6} wrap="wrap" align="flex-start" justify="center">
        <Box>
          <Text
            id={languageLabelId}
            fontSize="sm"
            fontWeight="medium"
            mb={2}
            color="foreground"
          >
            Language
          </Text>
          <Select.Root
            ids={{ label: languageLabelId }}
            collection={languageCollection}
            value={browseParams.language ? [browseParams.language] : [""]}
            onValueChange={(details) => {
              updateParam("language", details.value[0] ?? "");
            }}
            positioning={{ placement: "bottom-start", gutter: 2 }}
          >
            {/* custom styling to match StyledInput pattern on layer-01 */}
            <Select.Trigger
              w={LANGUAGE_WIDTH}
              minH="32px"
              h="32px"
              fontSize="14px"
              bg="field-02"
              borderColor="border-strong-01"
              _hover={{
                borderColor: "border-strong-02",
                bg: "tertiary/8",
                // the hover selector outranks focus, so keyboard focus keeps its border and fill here
                _focusVisible: { borderColor: "tertiary", bg: "field-02" },
              }}
              // its own resting border outranks the recipe's open border
              _expanded={{ borderColor: "border-strong-02" }}
              _focusVisible={{ borderColor: "tertiary" }}
              css={{
                padding: "0 12px",
              }}
            >
              <Select.ValueText
                placeholder="All Languages"
                color={browseParams.language ? "primary" : "foreground"}
              />
              <Select.Indicator color="foreground" />
            </Select.Trigger>
            <Select.Positioner>
              {/* content uses selectRecipe base styles; custom overrides for width and scroll */}
              <Select.Content
                w={LANGUAGE_WIDTH}
                maxH="300px"
                overflowY="auto"
                zIndex="popover"
              >
                {languageCollection.items.map((item) => (
                  <Select.Item key={item.value} item={item}>
                    {item.label}
                    <Select.ItemIndicator />
                  </Select.Item>
                ))}
              </Select.Content>
            </Select.Positioner>
          </Select.Root>
        </Box>

        <YearSelector
          ref={yearRef}
          minYear={browseParams.minYear}
          maxYear={browseParams.maxYear}
          onMinYearChange={yearAndRatingUpdates.minYear}
          onMaxYearChange={yearAndRatingUpdates.maxYear}
          pageSource={pageSource}
        />

        <RatingSelector
          ref={ratingRef}
          minRating={browseParams.minRating}
          maxRating={browseParams.maxRating}
          onMinRatingChange={yearAndRatingUpdates.minRating}
          onMaxRatingChange={yearAndRatingUpdates.maxRating}
        />
      </Flex>

      {/* row 3: action buttons - right-aligned */}
      <HStack gap={0} justify="flex-end" w="100%">
        {hasActiveParams && (
          <Button
            onClick={clearFilters}
            size="xs"
            variant="ghost"
            color="destructive"
            _hover={{ bg: "destructive/12", color: "destructive" }}
            aria-label="Clear all filters"
          >
            <Box as={FiX} mr="0.5" />
            Clear
          </Button>
        )}
        {onToggleCollapse && (
          <Button
            onClick={collapseFromPanel}
            size="xs"
            variant="ghost"
            color="tertiary"
            _hover={{ bg: "tertiary/8", color: "tertiary-hover" }}
            aria-label="Collapse advanced filters"
          >
            <Box as={FiChevronUp} mr="0.5" />
            Collapse
          </Button>
        )}
      </HStack>
    </VStack>
  );
};

export default AdvancedFiltersPanel;
