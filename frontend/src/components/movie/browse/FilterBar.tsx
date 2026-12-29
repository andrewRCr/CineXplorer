import { useRef, useState, type ComponentProps } from "react";
import { Badge, Box, Button, HStack } from "@chakra-ui/react";
import { LuSettings2 } from "react-icons/lu";
import { useShell } from "@/components/layout/shell/useShell";
import {
  showWords,
  type ShownFilms,
} from "@/components/movie/collection/shownFilms";
import { movePageToTop } from "@/hooks/pageHold";
import { pressArea, pressRoom } from "@/theme/touch-target";
import { countActiveParams } from "@/utilities/browseParamUtils";
import { pageFilters } from "@/utilities/filterValues";
import type { CatalogWindow } from "@/utilities/catalogWindow";
import FilterSheet from "./FilterSheet";
import QuickBrowseBar from "./QuickBrowseBar";
import SortDropdown from "./SortDropdown";
import WideFilterRow from "./WideFilterRow";

// where the longest sort fits beside Filters with room to spare, and where the word has to go for it to fit
const roomy = "@container (width >= 17.5rem)";
const iconOnly = "@container (width < 14.75rem)";

type FilterBarProps = ComponentProps<typeof QuickBrowseBar> & {
  releaseWindow: CatalogWindow | null;
  shown?: ShownFilms;
};

function PhoneFilterBar({
  browseParams,
  onBrowseParamsChange,
  pageSource,
  releaseWindow,
  shown,
}: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const count = countActiveParams(browseParams);
  const change: FilterBarProps["onBrowseParamsChange"] = (params) => {
    movePageToTop();
    onBrowseParamsChange(params);
  };

  return (
    <Box css={{ containerType: "inline-size" }}>
      <HStack
        justify="space-between"
        gap="1"
        py={`max(0.5rem, ${pressRoom("2.5rem")})`}
      >
        {/* a solid base, so what is behind the bar never shows through a control's words */}
        <Box bg="layer-01" borderRadius="md" flexShrink="0">
          <Button
            ref={opener}
            type="button"
            aria-label={count ? `Filters, ${count} on` : "Filters"}
            aria-haspopup="dialog"
            aria-expanded={open}
            variant={count ? "subtle" : "outline"}
            selected={count > 0}
            bg={count ? undefined : "field-02"}
            color="foreground"
            borderWidth="1px"
            minW="12"
            h="10"
            fontSize="sm"
            px="2"
            gap="1"
            flexShrink="0"
            css={[
              pressArea(),
              {
                "& svg": { w: "1rem", h: "1rem" },
                [roomy]: {
                  px: "3",
                  gap: "2",
                  "& svg": { w: "1.125rem", h: "1.125rem" },
                },
                [iconOnly]: { px: "1" },
              },
            ]}
            onClick={() => setOpen(true)}
          >
            <LuSettings2 aria-hidden="true" />
            <Box as="span" css={{ [iconOnly]: { display: "none" } }}>
              Filters
            </Box>
            {/* the space keeps the word and the number apart, as the button's name has them */}
            {count > 0 && " "}
            {count > 0 && (
              <Badge
                rounded="full"
                bg="imdb-gold"
                color="layer-01"
                px="1"
                fontSize="xs"
                fontWeight="bold"
              >
                {count}
              </Badge>
            )}
          </Button>
        </Box>
        <SortDropdown
          compact
          browseParams={browseParams}
          onSortChange={(sortBy) => change({ sortBy })}
          pageSource={pageSource}
        />
      </HStack>
      <FilterSheet
        filters={pageFilters(releaseWindow)}
        browseParams={browseParams}
        onChange={change}
        open={open}
        onClose={() => setOpen(false)}
        openerRef={opener}
        buttonWords={showWords(shown)}
      />
    </Box>
  );
}

export default function FilterBar(props: FilterBarProps) {
  const { isPhone, isWide } = useShell();
  if (isWide) return <WideFilterRow {...props} />;
  return isPhone ? (
    <PhoneFilterBar {...props} />
  ) : (
    <QuickBrowseBar {...props} />
  );
}
