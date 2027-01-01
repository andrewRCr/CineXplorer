import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from "react";
import {
  Badge,
  Box,
  Button,
  HStack,
  Text,
  type ButtonProps,
} from "@chakra-ui/react";
import { LuSettings2 } from "react-icons/lu";
import { useShell } from "@/components/layout/shell/useShell";
import {
  countWords,
  showWords,
  type ShownFilms,
} from "@/components/movie/collection/shownFilms";
import { clearedFilters } from "@/constants/browseDefaults";
import { movePageToTop } from "@/hooks/pageHold";
import { pressArea, pressRoom, touchSize } from "@/theme/touch-target";
import { countActiveParams } from "@/utilities/browseParamUtils";
import { generateBrowseUrl } from "@/utilities/browseUrlSync";
import { pageFilters } from "@/utilities/filterValues";
import FilterPopover from "./FilterPopover";
import FilterRows from "./FilterRows";
import FilterSheet from "./FilterSheet";
import SortDropdown from "./SortDropdown";
import WideFilterRow from "./WideFilterRow";

// where the longest sort fits beside Filters with room to spare, and where the word has to go for it to fit
const roomy = "@container (width >= 17.5rem)";
const iconOnly = "@container (width < 14.75rem)";
const controlHeight = "2.5rem";
const barPadding = `max(0.5rem, ${pressRoom(controlHeight)})`;
const filterButtonCss = {
  "& svg": { w: "1rem", h: "1rem" },
  [roomy]: {
    px: "3",
    gap: "2",
    "& svg": { w: "1.125rem", h: "1.125rem" },
  },
  [iconOnly]: { px: "1" },
};

type FilterBarProps = Omit<ComponentProps<typeof WideFilterRow>, "sortMenu"> & {
  shown?: ShownFilms;
};

function NarrowFilterBar({
  browseParams,
  onBrowseParamsChange,
  pageSource,
  releaseWindow,
  shown,
  isPhone,
  sheetRef,
  sortMenu,
}: FilterBarProps &
  Pick<ComponentProps<typeof WideFilterRow>, "sortMenu"> & {
    isPhone: boolean;
    sheetRef: RefObject<HTMLDivElement | null>;
  }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const count = countActiveParams(browseParams);
  const filters = pageFilters(releaseWindow);
  const change: FilterBarProps["onBrowseParamsChange"] = (params) => {
    const next =
      typeof params === "function"
        ? params(browseParams)
        : { ...browseParams, ...params };
    // a press that changes nothing, such as "Any" while nothing is on, leaves the visitor's place alone
    if (isPhone && generateBrowseUrl(next) !== generateBrowseUrl(browseParams))
      movePageToTop();
    onBrowseParamsChange(params);
  };

  const buttonProps = {
    type: "button",
    "aria-label": count ? `Filters, ${count} on` : "Filters",
    variant: count ? "subtle" : "outline",
    selected: count > 0,
    bg: count ? undefined : "field-02",
    color: "foreground",
    borderWidth: "1px",
    minW: "12",
    fontSize: "sm",
    px: "2",
    gap: "1",
    flexShrink: "0",
  } satisfies ButtonProps;

  const words = (
    <>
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
    </>
  );

  return (
    <Box css={{ containerType: "inline-size" }}>
      <HStack ref={controls} justify="space-between" gap="1" py={barPadding}>
        {isPhone ? (
          // a solid base, so what is behind the bar never shows through a control's words
          <Box bg="layer-01" borderRadius="md" flexShrink="0">
            <Button
              {...buttonProps}
              ref={opener}
              h="10"
              aria-haspopup="dialog"
              aria-expanded={open}
              css={[pressArea(), filterButtonCss]}
              onClick={() => setOpen(true)}
            >
              {words}
            </Button>
          </Box>
        ) : (
          <FilterPopover
            name="Filters"
            width={26.25}
            open={open}
            onOpenChange={setOpen}
            controls={controls}
            words={words}
            active={count > 0}
            triggerProps={{ ...buttonProps, css: filterButtonCss }}
            // the room under the control, less the space between it and the pop-up and the same above the bottom bar
            maxHeight={`calc(var(--room-above-bottom-bar, 100dvh) - ${barPadding} - ${controlHeight} - 1rem)`}
            footer={
              <HStack
                justify="space-between"
                ps="4"
                pe="2"
                borderTopWidth="1px"
                borderColor="border-strong-01"
              >
                <Text flex="1" minH="1lh" color="on-muted">
                  {countWords(shown)}
                </Text>
                <Button
                  variant="ghost"
                  color="destructive"
                  _hover={{ color: "destructive", bg: "tertiary/8" }}
                  css={touchSize}
                  onClick={(event) => {
                    event.currentTarget.focus({ preventScroll: true });
                    change(clearedFilters());
                  }}
                >
                  Clear all
                </Button>
              </HStack>
            }
          >
            {/* the pop-up's own edge is the rule above its first row */}
            <Box css={{ "& > :first-of-type": { borderTopWidth: "0" } }}>
              <FilterRows
                filters={filters}
                browseParams={browseParams}
                onChange={change}
              />
            </Box>
          </FilterPopover>
        )}
        <SortDropdown
          {...sortMenu}
          compact
          browseParams={browseParams}
          onSortChange={(sortBy) => change({ sortBy })}
          pageSource={pageSource}
        />
      </HStack>
      {isPhone && (
        <FilterSheet
          ref={sheetRef}
          filters={filters}
          browseParams={browseParams}
          onChange={change}
          open={open}
          onClose={() => setOpen(false)}
          openerRef={opener}
          buttonWords={showWords(shown)}
        />
      )}
    </Box>
  );
}

export default function FilterBar({
  rowRef,
  ...props
}: FilterBarProps & { rowRef: RefObject<HTMLDivElement | null> }) {
  const { isPhone, isWide } = useShell();
  const nextForm = isWide ? "wide" : isPhone ? "phone" : "tablet";
  const [form, setForm] = useState(nextForm);
  const [sortOpen, setSortOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  useLayoutEffect(() => {
    if (form !== nextForm) {
      const focused = document.activeElement;
      restoreFocus.current =
        !!rowRef.current?.contains(focused) ||
        !!sheet.current?.contains(focused);
      // replace the old controls and release the sheet's scroll lock before the new form paints
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSortOpen(false);
      setForm(nextForm);
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      rowRef.current
        ?.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')
        ?.focus({ preventScroll: true });
    }
  }, [form, nextForm, rowRef]);

  const sortMenu: ComponentProps<typeof WideFilterRow>["sortMenu"] = {
    open: sortOpen,
    onOpenChange: ({ open }) => setSortOpen(open),
  };
  if (form === "wide") return <WideFilterRow {...props} sortMenu={sortMenu} />;
  return (
    <NarrowFilterBar
      key={form}
      {...props}
      isPhone={form === "phone"}
      sheetRef={sheet}
      sortMenu={sortMenu}
    />
  );
}
