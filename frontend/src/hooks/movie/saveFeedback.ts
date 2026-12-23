import type {
    OrderedMovieList,
    UserMovieDataPatchSchema,
    UserMovieDataSaveResponse,
    UserMovieState,
} from "@/services/userMovieDataService";

const fields = [
    "user_watched",
    "user_on_watchlist",
    "user_next_up",
    "user_liked",
    "user_rating",
    "user_favorite",
] as const;

const listNames = {
    next_up: "Next Up",
    favorites: "Favorites",
} satisfies Record<OrderedMovieList, string>;

const memberships = [
    {
        field: "user_next_up",
        name: listNames.next_up,
        removed: "Moved out of Next Up",
    },
    {
        field: "user_favorite",
        name: listNames.favorites,
        removed: "Removed from Favorites",
    },
    {
        field: "user_on_watchlist",
        name: "watchlist",
        removed: "Removed from watchlist",
    },
] as const;

type Membership = (typeof memberships)[number];

const membershipTitle = (membership: Membership, record: UserMovieState) =>
    record[membership.field]
        ? `Added to ${membership.name}`
        : membership.removed;

const changedFields = (before: UserMovieState, record: UserMovieState) =>
    fields.filter((field) => before[field] !== record[field]);

const durationFor = (count: number) => (count > 1 ? 8000 : undefined);

const fullListMessage = (list: OrderedMovieList) =>
    `${listNames[list]} is full, so this film wasn't added back.`;

const fullListFeedback = (record: UserMovieDataSaveResponse) =>
    record.full_lists.map(fullListMessage);

function saveTitle(
    record: UserMovieState,
    sent: UserMovieDataPatchSchema,
    membership: Membership | undefined,
) {
    if (membership) return membershipTitle(membership, record);
    if ("user_rating" in sent)
        return record.user_rating === null ? "Rating cleared" : "Rated";
    if ("user_liked" in sent)
        return record.user_liked ? "Liked" : "Like removed";
    return record.user_watched ? "Marked as watched" : "Marked as not watched";
}

/** describe the confirmed change and capture the previous values for Undo */
export function saveFeedback(
    before: UserMovieState,
    record: UserMovieState,
    sent: UserMovieDataPatchSchema,
) {
    const changed = changedFields(before, record);
    const ruleChanged = (field: (typeof fields)[number]) =>
        !(field in sent) && changed.includes(field);
    const markedWatched = ruleChanged("user_watched") && record.user_watched;
    const removedWatchlist =
        ruleChanged("user_on_watchlist") && !record.user_on_watchlist;
    const removedNextUp = ruleChanged("user_next_up") && !record.user_next_up;
    const joinedWatchlist =
        ruleChanged("user_on_watchlist") && record.user_on_watchlist;
    const removedFavorite =
        ruleChanged("user_favorite") && !record.user_favorite;
    const clearedLike = ruleChanged("user_liked") && !record.user_liked;

    const removals = [
        removedWatchlist && "your watchlist",
        removedNextUp && listNames.next_up,
    ]
        .filter(Boolean)
        .join(" and ");
    const watchedAndRemovals = [
        markedWatched && "marked as watched",
        removals && `removed from ${removals}`,
    ]
        .filter(Boolean)
        .join(" and ");
    const description =
        [
            joinedWatchlist && "Also on your watchlist.",
            watchedAndRemovals && `Also ${watchedAndRemovals}.`,
            clearedLike && "Your like was removed.",
            removedFavorite && "Also removed from Favorites.",
        ]
            .filter(Boolean)
            .join(" ") || undefined;

    let undo: UserMovieDataPatchSchema = {};
    for (const field of changed) undo = { ...undo, [field]: before[field] };
    if (changed.includes("user_watched")) {
        // keep the watched rules from changing an otherwise unaffected companion
        undo.user_on_watchlist ??= record.user_on_watchlist;
        undo.user_liked ??= record.user_liked;
    }
    const membership = memberships.find(({ field }) => field in sent);
    return {
        title: saveTitle(record, sent, membership),
        description,
        duration: durationFor(changed.length),
        shouldToast:
            membership !== undefined ||
            sent.user_rating === null ||
            ruleChanged("user_on_watchlist") ||
            removedNextUp ||
            removedFavorite ||
            clearedLike,
        undo: changed.length ? undo : undefined,
    };
}

/** an add to a full Next Up still puts the film on the watchlist, which is then all there is to undo */
export const fullNextUpFeedback = (record: UserMovieDataSaveResponse) => ({
    ...saveFeedback(record.before, record, { user_on_watchlist: true }),
    description: "Next Up is full.",
});

/** the notices for an add that a full list left without effect */
export const fullListNotices = {
    next_up: {
        title: "Next Up is full",
        description: "Move a film out to make room.",
    },
    favorites: {
        title: "Favorites is full",
        description: "Remove a film to make room.",
    },
} satisfies Record<OrderedMovieList, { title: string; description: string }>;

const restoredLabels = (record: UserMovieState) => ({
    user_watched: record.user_watched ? "watched" : "not watched",
    user_on_watchlist: record.user_on_watchlist
        ? "on your watchlist"
        : "off your watchlist",
    user_next_up: record.user_next_up ? "in Next Up" : "out of Next Up",
    user_liked: record.user_liked ? "liked" : "not liked",
    user_rating: "your rating",
    user_favorite: record.user_favorite ? "in Favorites" : "out of Favorites",
});

/** describe the restored fields and capture their values before the press */
export function reversalFeedback(
    record: UserMovieDataSaveResponse,
    sent: UserMovieDataPatchSchema,
) {
    const changed = changedFields(record.before, record);
    const restored = changed.filter((field) => !(field in sent));
    const labels = restoredLabels(record);
    const names = restored.map((field) => labels[field]);
    const last = names.pop();
    const list = names.length ? `${names.join(", ")} and ${last}` : last;
    const blockedFavorite =
        sent.user_favorite === true &&
        record.full_lists.includes("favorites") &&
        !changed.includes("user_favorite");
    const description = [
        ...(list ? [`Also restored: ${list}.`] : []),
        ...record.full_lists
            .filter((list) => !blockedFavorite || list !== "favorites")
            .map(fullListMessage),
    ].join(" ");

    let discard: UserMovieDataPatchSchema = {};
    for (const field of restored)
        discard = { ...discard, [field]: record.before[field] };
    if (discard.user_watched === true) {
        // let marking Watched take the film off the watchlist without a removal entry
        delete discard.user_on_watchlist;
    }

    const membership = memberships.find(({ field }) => field in sent);
    return {
        title: blockedFavorite
            ? fullListMessage("favorites")
            : saveTitle(record, sent, membership),
        description: description || undefined,
        duration: durationFor(changed.length),
        shouldToast:
            membership !== undefined ||
            sent.user_rating === null ||
            restored.length > 0 ||
            record.full_lists.length > 0,
        discard: restored.length ? discard : undefined,
    };
}

/** confirm the memberships the Undo actually changed or could not restore */
export function undoFeedback(record: UserMovieDataSaveResponse) {
    const changed = changedFields(record.before, record);
    const [first, ...others] = memberships.filter(({ field }) =>
        changed.includes(field),
    );
    const [title, ...description] = [
        ...(first ? [membershipTitle(first, record)] : []),
        ...others.map(({ field, name }) => {
            const verb = record[field] ? "added to" : "removed from";
            return `Also ${verb} ${field === "user_on_watchlist" ? "your watchlist" : name}.`;
        }),
        ...fullListFeedback(record),
    ];
    if (!title) return;
    return {
        title,
        description: description.join(" ") || undefined,
        duration: durationFor(changed.length),
    };
}
