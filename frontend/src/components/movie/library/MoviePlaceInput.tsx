import {
  memo,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";
import { Input, useChakraContext, useRecipe } from "@chakra-ui/react";
import { ClassNames } from "@emotion/react";
import { hasNoPlaceFocus, type MoviePlaceReveal } from "./movieListFocus";

interface MoviePlaceInputProps {
  ref?: Ref<HTMLInputElement>;
  title: string;
  listName: string;
  position: number | null;
  maxPosition?: number;
  rankedClassName?: string;
  onPlace: (
    position: number,
    reveal: MoviePlaceReveal | null,
    focusTarget?: EventTarget | null,
  ) => void;
  onEditEnd?: (restoreFocus: boolean) => void;
}

const inputVariant = { variant: "outline", size: "sm" } as const;
const placeStyles = {
  w: "11",
  px: "1",
  textAlign: "center",
  fontWeight: "semibold",
  fontVariantNumeric: "tabular-nums",
} as const;
const rankedStyles = {
  ...placeStyles,
  bg: "primary",
  color: "on-primary",
  borderColor: "primary",
  focusRingColor: "on-primary",
} as const;
const unrankedStyles = {
  ...placeStyles,
  // the unranked field opens in a pop-up
  bg: "field-popover",
  color: "foreground",
  borderColor: "border-strong-01",
  focusRingColor: "ring",
} as const;

/** Resolve the same recipe and tokens once for a list of ranked fields. */
export function RankedMoviePlaceStyles({
  children,
}: {
  children: (className: string) => ReactNode;
}) {
  const recipe = useRecipe({ key: "input" });
  const system = useChakraContext();
  const styles = useMemo(
    () => system.css(recipe(inputVariant), rankedStyles),
    [recipe, system],
  );
  return (
    <ClassNames>
      {(classNames) =>
        children(classNames.cx(recipe.className, classNames.css(styles)))
      }
    </ClassNames>
  );
}

export const MoviePlaceInput = memo(function MoviePlaceInput({
  ref,
  title,
  listName,
  position,
  maxPosition = Number.MAX_SAFE_INTEGER,
  rankedClassName,
  onPlace,
  onEditEnd,
}: MoviePlaceInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const ranked = position !== null;

  function commit(
    reveal: MoviePlaceReveal | null,
    focusTarget?: EventTarget | null,
  ) {
    setDraft(null);
    const text = draft?.trim() ?? "";
    const requested = Number(text);
    if (/^[0-9]+$/.test(text) && requested >= 1) {
      const place = Math.min(requested, maxPosition);
      if (place !== position) onPlace(place, reveal, focusTarget);
    }
    onEditEnd?.(reveal !== null);
  }

  const inputProps = {
    ref,
    type: "text",
    inputMode: "numeric",
    autoComplete: "off",
    "aria-label": `Place of ${title} in ${listName}`,
    value: draft ?? position?.toString() ?? "",
    "data-place-draft": draft !== null ? "" : undefined,
    onFocus: (event) => event.currentTarget.select(),
    onChange: (event) => setDraft(event.currentTarget.value),
    onBlur: ({ currentTarget, relatedTarget }) =>
      commit(
        hasNoPlaceFocus(currentTarget, relatedTarget) ? "unfocused" : null,
        relatedTarget,
      ),
    onKeyDown: (event) => {
      if (event.nativeEvent.isComposing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        commit("focused");
      } else if (event.key === "Escape" && (draft !== null || onEditEnd)) {
        event.preventDefault();
        event.stopPropagation();
        setDraft(null);
        onEditEnd?.(true);
      }
    },
  } satisfies ComponentProps<"input"> & { "data-place-draft"?: string };

  return ranked && rankedClassName ? (
    <input {...inputProps} className={rankedClassName} />
  ) : (
    <Input
      {...inputProps}
      {...inputVariant}
      css={ranked ? rankedStyles : unrankedStyles}
    />
  );
});
