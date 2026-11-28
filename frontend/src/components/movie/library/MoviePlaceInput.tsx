import { useState } from "react";
import { Input } from "@chakra-ui/react";

interface MoviePlaceInputProps {
  title: string;
  listName: string;
  position: number | null;
  maxPosition: number;
  onPlace: (position: number, trigger: "enter" | "blur") => void;
}

export function MoviePlaceInput({
  title,
  listName,
  position,
  maxPosition,
  onPlace,
}: MoviePlaceInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const ranked = position !== null;

  function commit(trigger: "enter" | "blur") {
    setDraft(null);
    const text = draft?.trim() ?? "";
    const requested = Number(text);
    if (!/^[0-9]+$/.test(text) || requested < 1) return;

    const place = Math.min(requested, maxPosition);
    if (place !== position) onPlace(place, trigger);
  }

  return (
    <Input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={`Place of ${title} in ${listName}`}
      value={draft ?? position?.toString() ?? ""}
      variant="outline"
      size="sm"
      w="11"
      px="1"
      textAlign="center"
      fontWeight="semibold"
      fontVariantNumeric="tabular-nums"
      bg={ranked ? "primary" : "background"}
      color={ranked ? "on-primary" : "foreground"}
      borderColor={ranked ? "primary" : "border-strong-01"}
      focusRingColor={ranked ? "on-primary" : "ring"}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={() => commit("blur")}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Enter") {
          event.preventDefault();
          commit("enter");
        } else if (event.key === "Escape" && draft !== null) {
          event.preventDefault();
          event.stopPropagation();
          setDraft(null);
        }
      }}
    />
  );
}
