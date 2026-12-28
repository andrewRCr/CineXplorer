import { Button } from "@chakra-ui/react";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";
import { pressArea } from "@/theme/touch-target";

export function LibraryLogButton({
  returnFocus,
}: {
  returnFocus: () => HTMLElement | null;
}) {
  const { open } = useEntryDialog();
  return (
    <Button
      variant="subtle"
      css={pressArea()}
      onClick={() =>
        open({
          dateOn: true,
          filmChangeable: true,
          returnFocus,
          preferReturnFocus: true,
        })
      }
    >
      Log a film
    </Button>
  );
}
