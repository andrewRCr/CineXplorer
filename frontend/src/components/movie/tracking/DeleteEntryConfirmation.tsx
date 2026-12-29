import { Button, Dialog } from "@chakra-ui/react";
import { DialogFrame } from "@/components/core/DialogFrame";
import { pressArea } from "@/theme/touch-target";

interface DeleteEntryConfirmationProps {
  open: boolean;
  busy: boolean;
  restoreFocus: boolean;
  finalFocusEl: () => HTMLElement | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteEntryConfirmation({
  open,
  busy,
  restoreFocus,
  finalFocusEl,
  onCancel,
  onConfirm,
}: DeleteEntryConfirmationProps) {
  return (
    <Dialog.Root
      role="alertdialog"
      open={open}
      placement="center"
      size="sm"
      closeOnEscape={!busy}
      closeOnInteractOutside={!busy}
      restoreFocus={restoreFocus}
      finalFocusEl={finalFocusEl}
      onOpenChange={({ open: next }) => {
        if (!next && !busy) onCancel();
      }}
    >
      <DialogFrame>
        <Dialog.Header>
          <Dialog.Title>Delete this entry?</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>
          <Dialog.Description>
            This removes its date, rating and review. Watched and your current
            rating stay as they are.
          </Dialog.Description>
        </Dialog.Body>
        <Dialog.Footer>
          <Button
            variant="outline"
            css={pressArea()}
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            variant="solid"
            css={pressArea()}
            loading={busy}
            disabled={busy}
            onClick={onConfirm}
          >
            Delete
          </Button>
        </Dialog.Footer>
      </DialogFrame>
    </Dialog.Root>
  );
}
