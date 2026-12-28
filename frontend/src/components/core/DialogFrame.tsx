import { Dialog, Portal } from "@chakra-ui/react";

/** below `md`, the pixels a dialog keeps from the window's edges, and what it holds from the dialog's own sides */
const room = 16;

/**
 * sets where the dialog's top edge sits on a phone, with two parts of the height left over above it and three below.
 * the positioner is mounted anew at each opening, so the edge stays there while rows come and go. where a row takes
 * room from above the dialog, the edge stays at its new place once that row goes.
 */
function keepDialogTop(positioner: HTMLDivElement | null) {
  const dialog = positioner?.firstElementChild;
  if (!positioner || !(dialog instanceof HTMLElement)) return;
  let height = positioner.clientHeight;
  // these heights leave out the scale of the opening animation
  const heightLeft = () => Math.max(0, height - 2 * room - dialog.offsetHeight);
  let top = (heightLeft() * 2) / 5;
  const place = () => positioner.style.setProperty("--dialog-top", `${top}px`);
  place();

  const observer = new ResizeObserver(() => {
    // a window made shorter, as by turning the phone, gives the room back once it is taller again
    if (positioner.clientHeight !== height) {
      height = positioner.clientHeight;
      return;
    }
    if (heightLeft() >= top) return;
    top = heightLeft();
    place();
  });
  observer.observe(positioner);
  observer.observe(dialog);
  return () => observer.disconnect();
}

interface DialogFrameProps extends Dialog.ContentProps {
  /** the room above the dialog from `md` up, where its placement alone doesn't set it */
  wideTop?: Dialog.PositionerProps["pt"];
}

/**
 * the page's backdrop and the box of a small dialog, for use inside `Dialog.Root` around its header, body and footer.
 *
 * from `md` up the root's own size, placement and scroll behavior apply. below it the dialog is as tall as what it
 * holds and clear of the window's edges. when it grows past the window's foot, the room above it gives way first and
 * then its body scrolls.
 */
export function DialogFrame({ wideTop, ...content }: DialogFrameProps) {
  return (
    <Portal>
      <Dialog.Backdrop />
      <Dialog.Positioner
        ref={keepDialogTop}
        pt={{ md: wideTop }}
        mdDown={{
          flexDirection: "column",
          justifyContent: "flex-start",
          overflow: "hidden",
          p: `${room}px`,
          _before: { content: '""', flex: "0 1000000 var(--dialog-top, 0px)" },
        }}
      >
        <Dialog.Content
          bg="layer-01"
          color="foreground"
          mdDown={{
            flex: "0 1 auto",
            minH: "0",
            maxH: "100%",
            my: "0",
            "& > .chakra-dialog__header, & > .chakra-dialog__footer": {
              flexShrink: "0",
              px: `${room}px`,
            },
            "& > .chakra-dialog__body": { overflow: "auto", px: `${room}px` },
            "& > .chakra-dialog__footer": { flexWrap: "wrap" },
          }}
          {...content}
        />
      </Dialog.Positioner>
    </Portal>
  );
}
