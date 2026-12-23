import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createPath,
  NavigationType,
  resolvePath,
  useLocation,
  useNavigationType,
  type Location,
} from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, IconButton, Portal } from "@chakra-ui/react";
import { LuX } from "react-icons/lu";
import {
  EntryDialogContext,
  type EntryDialogOptions,
} from "@/contexts/EntryDialogContext";
import { EntryForm, type EntrySavedResult } from "./EntryForm";
import { showEntryFeedback } from "./entryDialogFeedback";
import { ROUTES } from "@/constants/routes";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { getChangeCount, getSaveSignal } from "@/lib/session";
import { normalizesLocation } from "@/utilities/urlNormalization";
import { returnPathFrom, signInRoute } from "@/utilities/returnPath";

interface Opening {
  options: EntryDialogOptions;
  id: number;
  owner: number;
  signal: AbortSignal;
}

export function EntryDialogHost({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const location = useLocation();
  const navigationType = useNavigationType();
  const auth = useAuthContext();
  const [navigation, setNavigation] = useState<{
    location: Location;
    signInOpeningId: number | null;
  }>({
    location,
    signInOpeningId: null,
  });
  const [request, setRequest] = useState<Opening | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [closedLocallyId, setClosedLocallyId] = useState<number | null>(null);
  const [reviewDirty, setReviewDirty] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const sequence = useRef(0);
  const active = useRef<Opening | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const fallback = useRef<EntryDialogOptions["returnFocus"]>(undefined);
  useLayoutEffect(() => {
    if (!request) return;
    const retire = () => {
      if (active.current !== request) return;
      active.current = null;
      opener.current = null;
      fallback.current = undefined;
      setRequest(null);
      setOpen(false);
      setReviewDirty(false);
      setDiscardOpen(false);
      setSaving(false);
    };
    if (request.owner !== getChangeCount() || request.signal.aborted) {
      retire();
      return;
    }
    request.signal.addEventListener("abort", retire, { once: true });
    return () => request.signal.removeEventListener("abort", retire);
  }, [request]);
  const { location: previousLocation, signInOpeningId } = navigation;
  if (previousLocation.key !== location.key) {
    const leavesSignIn =
      navigationType !== NavigationType.Pop &&
      signInRoute(previousLocation.pathname) === ROUTES.LOGIN &&
      createPath(location) ===
        createPath(resolvePath(returnPathFrom(previousLocation.search)));
    const normalizesSignInDestination =
      navigationType === NavigationType.Replace &&
      signInOpeningId === request?.id &&
      normalizesLocation(location.state, previousLocation.key);
    // carry only the active signed-in draft through automatic route corrections
    const continuesSignIn =
      (leavesSignIn || normalizesSignInDestination) &&
      isOpen &&
      auth?.status === "authenticated" &&
      request !== null &&
      request.owner === getChangeCount() &&
      !request.signal.aborted;
    setNavigation({
      location,
      signInOpeningId: continuesSignIn ? request.id : null,
    });
    if (!continuesSignIn) {
      setOpen(false);
      setDiscardOpen(false);
    }
  }
  const open = useCallback((options: EntryDialogOptions) => {
    const owner = getChangeCount();
    const opening = {
      options,
      owner,
      signal: getSaveSignal(owner),
      id: ++sequence.current,
    };
    active.current = opening;
    opener.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    fallback.current = options.returnFocus;
    setRequest(opening);
    setReviewDirty(false);
    setDiscardOpen(false);
    setSaving(false);
    setOpen(true);
  }, []);
  const value = useMemo(() => ({ open }), [open]);
  const owns = useCallback(
    (opening: Opening | null) =>
      opening !== null &&
      active.current === opening &&
      opening.owner === getChangeCount(),
    [],
  );
  const reviewChanged = useCallback(
    (dirty: boolean) => {
      if (owns(request)) setReviewDirty(dirty);
    },
    [owns, request],
  );
  const savingChanged = useCallback(
    (saving: boolean) => {
      if (owns(request)) setSaving(saving);
    },
    [owns, request],
  );
  const closeLocally = (opening: Opening | null) => {
    setClosedLocallyId(opening?.id ?? null);
    setOpen(false);
  };
  const requestClose = () => {
    if (!owns(request)) return;
    if (reviewDirty) setDiscardOpen(true);
    else closeLocally(request);
  };
  const question = saving
    ? {
        title: "Still saving your review",
        text: "If the save fails, what you typed will be lost.",
        stay: "Keep open",
        leave: "Close",
      }
    : {
        title: "Discard your review?",
        text: "Your changes to this review will be lost.",
        stay: "Keep editing",
        leave: "Discard",
      };
  // The navbar supplies a target that follows the viewport, including after sign-in.
  const returnToNavbar =
    request !== null &&
    closedLocallyId === request.id &&
    Boolean(request.options.returnFocusAfterSignIn);
  const returnFocus = () => {
    if (request && (returnToNavbar || signInOpeningId === request.id)) {
      const redirectedTarget = request.options.returnFocusAfterSignIn?.();
      if (redirectedTarget) return redirectedTarget;
    }
    return fallback.current?.() ?? null;
  };
  const restoreFocusAfterExit = () => {
    if (
      isOpen ||
      discardOpen ||
      !request ||
      (!returnToNavbar && signInOpeningId !== request.id)
    )
      return;
    // both dialog layers must finish releasing focus after discarding a draft
    requestAnimationFrame(() => {
      if (owns(request) && document.activeElement === document.body) {
        const target = returnFocus();
        if (target?.isConnected) target.focus();
      }
    });
  };
  const saved = (result: EntrySavedResult, opening: Opening) => {
    if (opening.owner !== getChangeCount()) return;
    if (owns(opening)) {
      setReviewDirty(false);
      setDiscardOpen(false);
      closeLocally(opening);
    }
    showEntryFeedback(client, result);
  };
  return (
    <EntryDialogContext.Provider value={value}>
      {children}
      <Dialog.Root
        open={isOpen}
        onOpenChange={({ open }) => {
          if (!open) requestClose();
        }}
        placement="center"
        size={{ mdDown: "full", md: "md" }}
        scrollBehavior="inside"
        onExitComplete={restoreFocusAfterExit}
        restoreFocus={request !== null && request.owner === getChangeCount()}
        finalFocusEl={() => {
          if (!owns(request)) return null;
          if (returnToNavbar || request?.options.preferReturnFocus) {
            const target = returnFocus();
            return target?.isConnected
              ? target
              : opener.current?.isConnected
                ? opener.current
                : null;
          }
          return opener.current?.isConnected ? opener.current : returnFocus();
        }}
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content
              maxW={{ base: "100dvw", md: "560px" }}
              bg="layer-01"
              color="foreground"
              aria-describedby={undefined}
            >
              <Dialog.Header>
                <Dialog.Title>
                  {request?.options.entry ? "Edit entry" : "Review or log"}
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                {isOpen && request && (
                  <EntryForm
                    key={request.id}
                    {...request.options}
                    owner={request.owner}
                    onSaved={(result) => saved(result, request)}
                    onCancel={requestClose}
                    onReviewDirtyChange={reviewChanged}
                    onSavingChange={savingChanged}
                  />
                )}
              </Dialog.Body>
              <Dialog.CloseTrigger asChild>
                <IconButton aria-label="Close" variant="ghost">
                  <LuX />
                </IconButton>
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
      <Dialog.Root
        role="alertdialog"
        open={discardOpen}
        onOpenChange={({ open }) => {
          if (owns(request)) setDiscardOpen(open);
        }}
        onExitComplete={restoreFocusAfterExit}
        restoreFocus={request !== null && request.owner === getChangeCount()}
        placement="center"
        size="sm"
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content bg="layer-01" color="foreground">
              <Dialog.Header>
                <Dialog.Title>{question.title}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Dialog.Description>{question.text}</Dialog.Description>
              </Dialog.Body>
              <Dialog.Footer>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (owns(request)) setDiscardOpen(false);
                  }}
                >
                  {question.stay}
                </Button>
                <Button
                  onClick={() => {
                    if (!owns(request)) return;
                    setDiscardOpen(false);
                    setReviewDirty(false);
                    closeLocally(request);
                  }}
                >
                  {question.leave}
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </EntryDialogContext.Provider>
  );
}
