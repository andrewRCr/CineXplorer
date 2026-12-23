import { Text } from "@chakra-ui/react";
import { filmCaptionHeight } from "./filmCaption";

export function FilmCreditLine({ label }: { label: string | null }) {
  return (
    <Text
      color="on-muted"
      fontFamily="body"
      fontSize="13px"
      height={`${filmCaptionHeight}px`}
      lineHeight={`${filmCaptionHeight}px`}
      truncate
    >
      {label}
    </Text>
  );
}
