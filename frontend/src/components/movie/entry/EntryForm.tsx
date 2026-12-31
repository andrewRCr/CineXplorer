import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Button, HStack, Stack, Text } from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import { MoviePicker } from "@/components/movie/MoviePicker";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import {
  isReviewConflict,
  mayHaveLanded,
  refreshFilms,
  useMovieEntries,
} from "@/hooks/movie/useMovieEntries";
import {
  saveMutationOptions,
  useUserMovieState,
} from "@/hooks/movie/useUserMovieState";
import { movieEntriesQuery } from "@/lib/queries";
import { createSaveToastId, getChangeCount } from "@/lib/session";
import {
  onTouch,
  pressArea,
  pressAreaUnder,
  pressRoom,
} from "@/theme/touch-target";
import { toaster } from "@/components/core/chakra/toaster";
import { usePlaceForNotices } from "@/components/core/noticePlacement";
import type { MoviePickerItem } from "@/types/movie";
import { EntryFormFields } from "./EntryFormFields";
import {
  entryFields,
  localToday,
  isRewatch,
  type EntryField,
  type EntryFields,
  type FormValues,
} from "./entryFormValues";
import type { EntryDialogOptions } from "@/contexts/EntryDialogContext";
import type {
  MovieEntries,
  UserMovieDataPatchSchema,
  UserMovieDataSchema,
  UserMovieState,
} from "@/services/userMovieDataService";

export type EntrySavedResult = {
  title: string;
  dateOn: boolean;
  record: UserMovieDataSchema;
  sent: UserMovieDataPatchSchema;
  before: UserMovieState;
} & ({ kind: "create"; entryId: number } | { kind: "save" | "edit" });
type CreateAttempt = {
  entries: MovieEntries["entries"];
  pending: boolean;
  notice?: string;
};
const markFields: EntryField[] = ["rating", "liked"];
const editFields: EntryField[] = [
  "watched_on",
  "review",
  "rewatch",
  ...markFields,
];
const openAdvice =
  "Check your connection and save again. It won't be logged twice.";
const closedAdvice = "Check the film's log before you log it again.";

export interface EntryFormProps extends EntryDialogOptions {
  owner?: number;
  onSaved: (result: EntrySavedResult) => void;
  onCancel: () => void;
  onReviewDirtyChange: (dirty: boolean) => void;
  onSavingChange: (saving: boolean) => void;
}

/** "Liked" takes a press 18px down from its middle and the buttons under it one 24px up, so at small text they part */
const underLiked =
  "max(0px, calc(42px - {sizes.5} / 2 - {spacing.4} - {sizes.10} / 2))";

/** the place of the form's buttons, its last row, which a failed save's notice asks the visitor to press again */
function buttonsPlace(form: HTMLElement) {
  const { top, bottom } = (
    form.querySelector('[type="submit"]')?.parentElement ?? form
  ).getBoundingClientRect();
  return { controls: { top, bottom }, opener: null, modal: true };
}

export function EntryForm({
  film: initialFilm,
  dateOn,
  filmChangeable,
  entry,
  owner: openingOwner,
  onSaved,
  onCancel,
  onReviewDirtyChange,
  onSavingChange,
}: EntryFormProps) {
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  usePlaceForNotices(form, buttonsPlace);
  const [owner] = useState(() => openingOwner ?? getChangeCount());
  const [draftId] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const attempts = useRef(new Map<number, CreateAttempt>());
  const [lostFilms, setLostFilms] = useState(() => new Set<number>());
  // a save whose outcome is unknown may have landed, so the fields it sent keep being sent for its film
  const [fieldsSent, setFieldsSent] = useState(
    () => new Map<number, EntryField[]>(),
  );
  // a changed review replaces only the one the form opened with, or this form's own once the log shows that an
  // unconfirmed save landed; after the visitor hears that it was changed elsewhere, it replaces any until then
  const reviewCheck = useRef({
    was: entry?.review ?? null,
    waived: false,
    unconfirmed: new Set<string | null>(),
  });
  const formOpen = useRef(false);
  useLayoutEffect(() => {
    formOpen.current = true;
    const byFilm = attempts.current;
    return () => {
      formOpen.current = false;
      if (owner !== getChangeCount()) return;
      const lost: number[] = [];
      for (const [tmdbId, { notice, pending }] of byFilm) {
        if (!notice) continue;
        // the toaster flushes synchronously, so update it after the form unmounts
        queueMicrotask(() => {
          if (owner !== getChangeCount()) return;
          toaster.update(notice, (toast) => ({
            ...toast,
            description: closedAdvice,
          }));
        });
        // an in-flight retry will refresh once its outcome is known
        if (!pending) lost.push(tmdbId);
      }
      if (lost.length) refreshFilms(client, owner, lost);
      byFilm.clear();
    };
  }, [client, owner]);
  const today = localToday();
  const [film, setFilm] = useState(initialFilm);
  const initialized = useRef<number | undefined>(undefined);
  const rewatchChosen = useRef(false);
  const log = useQuery({
    ...movieEntriesQuery(film?.tmdbId ?? 0),
    enabled: film !== undefined,
  });
  const { state } = useUserMovieState(film?.tmdbId, log.data?.record);
  const writes = useMovieEntries(film?.tmdbId ?? 0);
  const save = useMutation(saveMutationOptions(film?.tmdbId ?? 0));
  const defaults: FormValues = {
    dateOn: entry ? entry.watched_on !== null : dateOn,
    watchedOn: entry?.watched_on ?? today,
    rating: entry ? entry.rating : null,
    review: entry?.review ?? "",
    rewatch: entry?.rewatch ?? false,
    liked: false,
  };
  const {
    control,
    register,
    getValues,
    reset,
    setValue,
    handleSubmit,
    formState,
  } = useForm<FormValues>({ defaultValues: defaults, mode: "onChange" });
  const watched = useWatch({ control });
  const values: FormValues = {
    dateOn: watched.dateOn ?? defaults.dateOn,
    watchedOn: watched.watchedOn ?? defaults.watchedOn,
    rating: watched.rating ?? null,
    review: watched.review ?? defaults.review,
    rewatch: watched.rewatch ?? defaults.rewatch,
    liked: watched.liked ?? defaults.liked,
  };
  // a field counts as changed against what the form opened with, not values saved since, and always once it is
  // in fieldsSent. a new log always sends its own fields, so only the film's marks count there
  const openedWith = formState.defaultValues;
  const changedFields = (form: FormValues) => {
    const fields = entryFields(form);
    const opened: Partial<EntryFields> = {
      rating: openedWith?.rating,
      ...entry,
      liked: openedWith?.liked,
    };
    const sent = film ? fieldsSent.get(film.tmdbId) : undefined;
    return (entry ? editFields : markFields).filter(
      (field) => fields[field] !== opened[field] || sent?.includes(field),
    );
  };
  const changes = changedFields(values);
  useEffect(() => {
    if (!film || !log.data || initialized.current === film.tmdbId) return;
    const current = getValues();
    // keep the fields registered, so typing that lands before the next render isn't dropped
    reset(
      {
        ...current,
        rating: entry ? entry.rating : state.user_rating,
        liked: state.user_liked,
        ...(entry ? { rewatch: entry.rewatch } : {}),
      },
      { keepFieldsRef: true },
    );
    initialized.current = film.tmdbId;
  }, [film, log.data, state, entry, getValues, reset]);
  useEffect(() => {
    if (!film || entry || rewatchChosen.current || !log.data) return;
    const entries =
      attempts.current.get(film.tmdbId)?.entries ?? log.data.entries;
    setValue("rewatch", isRewatch(entries, values.watchedOn));
  }, [film, entry, log.data, values.watchedOn, setValue]);
  useEffect(() => {
    if (!entry || !log.data) return;
    const stored =
      log.data.entries.find(({ id }) => id === entry.id)?.review ?? null;
    // a save that got no answer turns out to have landed, so later saves are checked against its text
    if (reviewCheck.current.unconfirmed.has(stored)) {
      reviewCheck.current.was = stored;
      reviewCheck.current.waived = false;
    }
    // data is the same object after a read that finds nothing new, so the time of the read counts too
  }, [entry, log.data, log.dataUpdatedAt]);
  const reviewDirty =
    values.review !== (entry?.review ?? "") || changes.includes("review");
  useEffect(
    () => onReviewDirtyChange(reviewDirty),
    [reviewDirty, onReviewDirtyChange],
  );
  useEffect(
    () => onSavingChange(formState.isSubmitting),
    [formState.isSubmitting, onSavingChange],
  );
  const dateValid =
    !values.dateOn ||
    (values.watchedOn.length === 10 && values.watchedOn <= today);
  const hasReview = values.review.trim().length > 0;
  const needsEntryContent =
    !values.dateOn &&
    !hasReview &&
    (entry || (film && lostFilms.has(film.tmdbId)));
  const changed =
    changes.length > 0 || (!entry && (values.dateOn || hasReview));
  // an edit's failed save reads the log again; when that fails too, the form keeps the log it has
  const logFailed = entry ? log.isLoadingError : log.isError;
  const inert =
    !film || !log.data || log.isPending || logFailed || formState.isSubmitting;
  const canSave =
    !inert &&
    dateValid &&
    changed &&
    values.review.length <= 10000 &&
    !needsEntryContent;
  const submit = async (values: FormValues) => {
    if (!canSave || !film || !log.data || owner !== getChangeCount()) return;
    const fields = entryFields(values);
    const changes = changedFields(values);
    const sent: UserMovieDataPatchSchema = {
      ...(changes.includes("liked") ? { user_liked: values.liked } : {}),
      ...(values.dateOn ? { user_watched: true } : {}),
    };
    let attempt: CreateAttempt | undefined;
    try {
      if (!entry && !values.dateOn && !values.review.trim()) {
        if (changes.includes("rating")) sent.user_rating = values.rating;
        const record = await save.mutateAsync({
          kind: "save",
          changes: sent,
          silent: true,
          change: owner,
        });
        if (owner === getChangeCount())
          onSaved({
            kind: "save",
            title: film.title,
            dateOn: false,
            before: record.before,
            record,
            sent,
          });
        return;
      }
      const sends = (field: EntryField) =>
        changes.includes(field) || (!entry && field !== "liked");
      const data = {
        ...(sends("watched_on") ? { watched_on: fields.watched_on } : {}),
        ...(sends("rating") ? { rating: fields.rating } : {}),
        ...(sends("review") ? { review: fields.review } : {}),
        ...(sends("rewatch") && values.dateOn
          ? { rewatch: fields.rewatch }
          : {}),
        ...(sends("liked") ? { liked: fields.liked } : {}),
      };
      const saved = { title: film.title, dateOn: values.dateOn, sent };
      if (entry) {
        const { waived, was } = reviewCheck.current;
        const { before, record } = await writes.editEntry(entry.id, {
          ...data,
          ...(sends("review") && !waived ? { review_was: was } : {}),
        });
        if (owner === getChangeCount())
          onSaved({ kind: "edit", before, record, ...saved });
        return;
      }
      const draft = attempts.current.get(film.tmdbId) ?? {
        entries: log.data.entries,
        pending: true,
      };
      attempts.current.set(film.tmdbId, draft);
      attempt = draft;
      draft.pending = true;
      const result = await writes.createEntry({ ...data, draft_id: draftId });
      if (owner === getChangeCount()) {
        if (draft.notice) toaster.remove(draft.notice);
        draft.notice = undefined;
        onSaved({
          kind: "create",
          entryId: result.entry.id,
          before: result.before,
          record: result.record,
          ...saved,
        });
      }
    } catch (error) {
      if (owner !== getChangeCount()) return;
      const keepSending = (more: EntryField[]) =>
        setFieldsSent((films) =>
          new Map(films).set(film.tmdbId, [
            ...(films.get(film.tmdbId) ?? []),
            ...more,
          ]),
        );
      if (mayHaveLanded(error)) {
        keepSending(
          attempt ? changes.filter((field) => field === "liked") : changes,
        );
        if (changes.includes("review"))
          reviewCheck.current.unconfirmed.add(fields.review);
      }
      if (entry && isReviewConflict(error)) {
        keepSending(["review"]);
        reviewCheck.current.waived = true;
        reviewCheck.current.unconfirmed.clear();
        toaster.error({
          id: createSaveToastId(),
          title: "This review was changed elsewhere.",
          description: formOpen.current
            ? "Save again to replace it."
            : "Your changes weren't saved.",
        });
        // the save is over, though Save stays off for a moment, so the rest of a double click doesn't answer a notice
        // no one has read
        onSavingChange(false);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      if (!attempt || !mayHaveLanded(error)) return;
      if (!attempt.notice && formOpen.current)
        setLostFilms((films) => new Set(films).add(film.tmdbId));
      // a toast still fading out swallows a new one with its ID
      if (attempt.notice) toaster.remove(attempt.notice);
      attempt.notice = createSaveToastId();
      toaster.error({
        id: attempt.notice,
        title: "Couldn't confirm the save.",
        description: formOpen.current ? openAdvice : closedAdvice,
      });
    } finally {
      if (attempt) {
        attempt.pending = false;
        if (!formOpen.current && attempt.notice)
          refreshFilms(client, owner, [film.tmdbId]);
      }
    }
  };
  const choose = (film: MoviePickerItem | undefined) => {
    initialized.current = undefined;
    rewatchChosen.current = false;
    setFilm(film);
  };
  return (
    <form
      ref={setForm}
      onSubmit={(event) => {
        void handleSubmit(submit)(event);
      }}
      noValidate
    >
      <Stack gap="4">
        {film ? (
          <HStack>
            {film.posterPath ? (
              <TmdbPicture
                src={`https://image.tmdb.org/t/p/w92${film.posterPath}`}
                alt=""
                boxProps={{ w: "12", aspectRatio: "2 / 3" }}
                fallback={
                  <PosterPlaceholder
                    aria-label="Poster unavailable"
                    w="full"
                    h="full"
                  />
                }
              />
            ) : (
              <PosterPlaceholder aria-label="Poster unavailable" w="12" />
            )}
            <HStack flex="1" minW="0" wrap="wrap">
              {/* no basis: "Change" drops under the title only where the title's longest word leaves it no room */}
              <Stack gap="1" flex="1 1 0" maxW="full">
                <Text fontWeight="semibold" overflowWrap="break-word">
                  {film.title}
                </Text>
                <Text>{film.year ?? "Year unknown"}</Text>
              </Stack>
              {filmChangeable && !entry && (
                <Button
                  type="button"
                  variant="ghost"
                  css={pressArea()}
                  disabled={formState.isSubmitting}
                  onClick={() => choose(undefined)}
                >
                  Change
                </Button>
              )}
            </HStack>
          </HStack>
        ) : (
          <MoviePicker disabled={formState.isSubmitting} onSelect={choose} />
        )}
        {film && log.isPending && (
          <Text role="status">Loading this film's log…</Text>
        )}
        {film && logFailed && (
          <Box role="alert" css={onTouch({ mb: pressRoom("{sizes.10}") })}>
            <Text>Couldn't load this film's log.</Text>
            <Button
              type="button"
              css={pressAreaUnder("{sizes.10}")}
              onClick={() => void log.refetch()}
            >
              Retry
            </Button>
          </Box>
        )}
        <EntryFormFields
          form={{ control, register, getValues, setValue }}
          values={values}
          inert={inert}
          today={today}
          dateValid={dateValid}
          onRewatchChosen={() => {
            rewatchChosen.current = true;
          }}
        />
        {needsEntryContent && (
          <Text role="alert">An entry needs a date or a review.</Text>
        )}
        <HStack justify="end" wrap="wrap" mt={underLiked}>
          <Button
            type="button"
            variant="secondary"
            css={pressArea()}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            css={pressArea()}
            disabled={!canSave}
            loading={formState.isSubmitting}
            loadingText="Saving…"
          >
            Save
          </Button>
        </HStack>
      </Stack>
    </form>
  );
}
