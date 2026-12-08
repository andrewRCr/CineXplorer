import { Button } from "@chakra-ui/react";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";

export function LibraryLogButton({
  returnFocus,
}: {
  returnFocus: () => HTMLElement | null;
}) {
  const { open } = useEntryDialog();
  return (
    <Button
      variant="subtle"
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
