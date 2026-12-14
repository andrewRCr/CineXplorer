import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Button, HStack, Image, Stack, Text } from "@chakra-ui/react";
import PosterPlaceholder from "@/assets/PosterPlaceholder";
import { MoviePicker } from "@/components/movie/MoviePicker";
import {
  isLostCreate,
  refreshAfterLostCreate,
  useMovieEntries,
} from "@/hooks/movie/useMovieEntries";
import {
  saveMutationOptions,
  useUserMovieState,
} from "@/hooks/movie/useUserMovieState";
import { movieEntriesQuery } from "@/lib/queries";
import { createSaveToastId, getChangeCount } from "@/lib/session";
import { toaster } from "@/components/core/chakra/toaster";
import type { MoviePickerItem } from "@/types/movie";
import { EntryFormFields } from "./EntryFormFields";
import { localToday, isRewatch, type FormValues } from "./entryFormValues";
import type { EntryDialogOptions } from "@/contexts/EntryDialogContext";
import type {
  MovieEntries,
  UserMovieDataPatchSchema,
  UserMovieDataSchema,
  UserMovieState,
} from "@/services/userMovieDataService";

export type EntrySavedResult = {
  dateOn: boolean;
  record: UserMovieDataSchema;
  sent: UserMovieDataPatchSchema;
} & (
  | { kind: "create"; entryId: number; before: UserMovieState }
  | { kind: "save"; before: UserMovieState }
  | { kind: "edit"; shown: UserMovieState }
);
type CreateAttempt = {
  entries: MovieEntries["entries"];
  pending: boolean;
  notice?: string;
};
const openAdvice =
  "Check your connection and save again. It won't be logged twice.";
const closedAdvice = "Check the film's log before you log it again.";

export interface EntryFormProps extends EntryDialogOptions {
  owner?: number;
  onSaved: (result: EntrySavedResult) => void;
  onCancel: () => void;
  onReviewDirtyChange: (dirty: boolean) => void;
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
}: EntryFormProps) {
  const [owner] = useState(() => openingOwner ?? getChangeCount());
  const [draftId] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const attempts = useRef(new Map<number, CreateAttempt>());
  const [lostFilms, setLostFilms] = useState(() => new Set<number>());
  // a save that got no answer may still have landed, so the marks it sent are remembered for its film
  const [marksSent, setMarksSent] = useState(
    () => new Map<number, { liked?: boolean; rating?: number | null }>(),
  );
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
      if (lost.length) refreshAfterLostCreate(client, owner, lost);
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
  // Like and the rating count as changed against what the form opened with, not marks saved since, and
  // against what a save with no answer sent
  const openedWith = formState.defaultValues;
  const marksChanged = (form: FormValues) => {
    const sent = film ? marksSent.get(film.tmdbId) : undefined;
    return {
      liked:
        form.liked !== openedWith?.liked ||
        (sent?.liked !== undefined && form.liked !== sent.liked),
      rating:
        form.rating !== openedWith?.rating ||
        (sent?.rating !== undefined && form.rating !== sent.rating),
    };
  };
  const marks = marksChanged(values);
  useEffect(() => {
    if (!film || !log.data || initialized.current === film.tmdbId) return;
    const current = getValues();
    reset({
      ...current,
      rating: entry ? entry.rating : state.user_rating,
      liked: state.user_liked,
      ...(entry ? { rewatch: entry.rewatch } : {}),
    });
    initialized.current = film.tmdbId;
  }, [film, log.data, state, entry, getValues, reset]);
  useEffect(() => {
    if (!film || entry || rewatchChosen.current || !log.data) return;
    const entries =
      attempts.current.get(film.tmdbId)?.entries ?? log.data.entries;
    setValue("rewatch", isRewatch(entries, values.watchedOn));
  }, [film, entry, log.data, values.watchedOn, setValue]);
  const startingReview = entry?.review ?? "";
  useEffect(
    () => onReviewDirtyChange(values.review !== startingReview),
    [values.review, startingReview, onReviewDirtyChange],
  );
  const dateValid =
    !values.dateOn ||
    (values.watchedOn.length === 10 && values.watchedOn <= today);
  const hasReview = values.review.trim().length > 0;
  const needsEntryContent =
    !values.dateOn &&
    !hasReview &&
    (entry || (film && lostFilms.has(film.tmdbId)));
  const changed = entry
    ? (values.dateOn ? values.watchedOn : null) !== entry.watched_on ||
      values.rating !== entry.rating ||
      (hasReview ? values.review : null) !== entry.review ||
      (values.dateOn && values.rewatch) !== entry.rewatch ||
      marks.liked
    : values.dateOn || hasReview || marks.rating || marks.liked;
  const inert =
    !film ||
    !log.data ||
    log.isPending ||
    log.isError ||
    formState.isSubmitting;
  const canSave =
    !inert &&
    dateValid &&
    changed &&
    values.review.length <= 10000 &&
    !needsEntryContent;
  const submit = async (values: FormValues) => {
    if (!canSave || !film || !log.data || owner !== getChangeCount()) return;
    const shown = state;
    const changedNow = marksChanged(values);
    const sentEarlier = marksSent.get(film.tmdbId);
    const sending = {
      liked: changedNow.liked || sentEarlier?.liked !== undefined,
      rating: changedNow.rating || sentEarlier?.rating !== undefined,
    };
    const sent: UserMovieDataPatchSchema = {
      ...(sending.liked ? { user_liked: values.liked } : {}),
      ...(values.dateOn ? { user_watched: true } : {}),
    };
    let attempt: CreateAttempt | undefined;
    try {
      if (!entry && !values.dateOn && !values.review.trim()) {
        if (sending.rating) sent.user_rating = values.rating;
        const record = await save.mutateAsync({
          kind: "save",
          changes: sent,
          silent: true,
          change: owner,
        });
        if (owner === getChangeCount())
          onSaved({
            kind: "save",
            dateOn: false,
            before: record.before,
            record,
            sent,
          });
        return;
      }
      const data = {
        watched_on: values.dateOn ? values.watchedOn : null,
        rating: values.rating,
        review: values.review.trim() ? values.review : null,
        ...(values.dateOn ? { rewatch: values.rewatch } : {}),
        ...(sending.liked ? { liked: values.liked } : {}),
      };
      const saved = { dateOn: values.dateOn, sent };
      if (entry) {
        const { record } = await writes.editEntry(entry.id, data);
        if (owner === getChangeCount())
          onSaved({ kind: "edit", shown, record, ...saved });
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
      if (owner !== getChangeCount() || !isLostCreate(error)) return;
      setMarksSent((films) =>
        new Map(films).set(film.tmdbId, {
          ...films.get(film.tmdbId),
          ...(sent.user_liked !== undefined ? { liked: sent.user_liked } : {}),
          ...(sent.user_rating !== undefined
            ? { rating: sent.user_rating }
            : {}),
        }),
      );
      if (!attempt) return;
      if (!attempt.notice && formOpen.current)
        setLostFilms((films) => new Set(films).add(film.tmdbId));
      // a toast still fading out swallows a new one with its ID
      if (attempt.notice) toaster.remove(attempt.notice);
      attempt.notice = createSaveToastId();
      toaster.error({
        id: attempt.notice,
        title: "Couldn't confirm the save",
        description: formOpen.current ? openAdvice : closedAdvice,
      });
    } finally {
      if (attempt) {
        attempt.pending = false;
        if (!formOpen.current && attempt.notice)
          refreshAfterLostCreate(client, owner, [film.tmdbId]);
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
      onSubmit={(event) => {
        void handleSubmit(submit)(event);
      }}
      noValidate
    >
      <Stack gap="4">
        {film ? (
          <HStack>
            {film.posterPath ? (
              <Image
                src={`https://image.tmdb.org/t/p/w92${film.posterPath}`}
                alt=""
                w="12"
              />
            ) : (
              <PosterPlaceholder aria-label="Poster unavailable" w="12" />
            )}
            <Stack gap="1">
              <Text fontWeight="semibold">{film.title}</Text>
              <Text>{film.year ?? "Year unknown"}</Text>
            </Stack>
            {filmChangeable && !entry && (
              <Button
                type="button"
                variant="ghost"
                disabled={formState.isSubmitting}
                onClick={() => choose(undefined)}
              >
                Change
              </Button>
            )}
          </HStack>
        ) : (
          <MoviePicker disabled={formState.isSubmitting} onSelect={choose} />
        )}
        {film && log.isPending && (
          <Text role="status">Loading this film's log…</Text>
        )}
        {film && log.isError && (
          <Box role="alert">
            <Text>Couldn't load this film's log.</Text>
            <Button type="button" onClick={() => void log.refetch()}>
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
        <HStack justify="end">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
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
