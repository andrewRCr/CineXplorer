import { Select, createListCollection } from "@chakra-ui/react";
import { useMemo, useState } from "react";
import {
  browseSelectTriggerProps,
  BROWSE_SELECT_TRIGGER_CSS,
} from "@/components/movie/browse/selectStyles";
import type { LibrarySortOption } from "./librarySort";

interface Props {
  options: LibrarySortOption[];
  value: string;
  onChange: (value: string) => void;
}
export default function LibrarySortSelect({ options, value, onChange }: Props) {
  const [hasOpened, setHasOpened] = useState(false);
  const collection = useMemo(
    () =>
      createListCollection({
        items: options.map((option) => ({
          label: option.label,
          value: `${option.sort}:${option.direction}`,
        })),
      }),
    [options],
  );
  return (
    <Select.Root
      collection={collection}
      positioning={{ placement: "bottom-end" }}
      value={[value]}
      display="flex"
      flexDirection="row"
      alignItems="center"
      gap={2}
      w="auto"
      minW={0}
      onOpenChange={({ open }) => {
        if (open) setHasOpened(true);
      }}
      onValueChange={({ value: values }) => {
        if (values[0]) onChange(values[0]);
      }}
    >
      <Select.Label
        color="on-muted"
        fontSize="sm"
        srOnly={{ base: true, md: false }}
        whiteSpace="nowrap"
      >
        Sort by
      </Select.Label>
      <Select.Trigger
        // the sort select sits on the page
        {...browseSelectTriggerProps("field-01")}
        css={BROWSE_SELECT_TRIGGER_CSS}
        w="52"
        minW="12"
        borderRadius="sm"
      >
        <Select.ValueText truncate />
        <Select.Indicator flexShrink={0} />
      </Select.Trigger>
      <Select.Positioner>
        <Select.Content minW="52">
          {/* keep the trigger's listbox target and preserve the closing animation */}
          {hasOpened &&
            collection.items.map((item) => (
              <Select.Item key={item.value} item={item}>
                {item.label}
                <Select.ItemIndicator />
              </Select.Item>
            ))}
        </Select.Content>
      </Select.Positioner>
    </Select.Root>
  );
}
