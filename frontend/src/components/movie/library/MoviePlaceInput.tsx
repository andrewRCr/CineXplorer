import {
  memo,
  useEffect,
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
  position: number;
  maxPosition?: number;
  rankedClassName?: string;
  onPlace: (position: number, reveal: MoviePlaceReveal | null) => void;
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
  const [focused, setFocused] = useState(false);

  // a tooltip open over the page stops Escape on the document before it reaches the field, so the field takes it
  // there too while it has focus: one press closes the tooltip and the edit
  useEffect(() => {
    if (!focused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      if (draft === null && !onEditEnd) return;
      event.preventDefault();
      event.stopPropagation();
      setDraft(null);
      onEditEnd?.(true);
    };
    document.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      document.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [focused, draft, onEditEnd]);

  function commit(reveal: MoviePlaceReveal | null) {
    setDraft(null);
    const text = draft?.trim() ?? "";
    const requested = Number(text);
    if (/^[0-9]+$/.test(text) && requested >= 1) {
      const place = Math.min(requested, maxPosition);
      if (place !== position) onPlace(place, reveal);
    }
    onEditEnd?.(reveal !== null);
  }

  const inputProps = {
    ref,
    type: "text",
    inputMode: "numeric",
    autoComplete: "off",
    "aria-label": `Place of ${title} in ${listName}`,
    value: draft ?? position.toString(),
    "data-place-draft": draft !== null ? "" : undefined,
    onFocus: (event) => {
      setFocused(true);
      event.currentTarget.select();
    },
    onChange: (event) => setDraft(event.currentTarget.value),
    onBlur: ({ currentTarget, relatedTarget }) => {
      setFocused(false);
      commit(
        hasNoPlaceFocus(currentTarget, relatedTarget) ? "unfocused" : null,
      );
    },
    onKeyDown: (event) => {
      if (event.nativeEvent.isComposing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        commit("focused");
      }
    },
  } satisfies ComponentProps<"input"> & { "data-place-draft"?: string };

  return rankedClassName ? (
    <input {...inputProps} className={rankedClassName} />
  ) : (
    <Input {...inputProps} {...inputVariant} css={rankedStyles} />
  );
});
